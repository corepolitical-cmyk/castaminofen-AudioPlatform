import dotenv from "dotenv";
import { resolve } from "node:path";
dotenv.config({ path: resolve(process.cwd(), "../../.env") });
import { createHash } from "node:crypto";
import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { Pool } from "pg";
import feeds from "./data/rss-sources.json";
import { processFeed, type FeedJob } from "./rss/feed-processor";
import {
  assertWaveformTools,
  processEpisodeWaveform,
  waveformJobId,
} from "./audio/waveform-processor";

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6390";
const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});
const queueName = "rss-import";
const queue = new Queue(queueName, { connection });
const waveformQueueName = "audio-waveform";
const waveformQueue = new Queue(waveformQueueName, { connection });
let waveformPoll: ReturnType<typeof setInterval> | undefined;

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL)
    throw new Error("DATABASE_URL is required by the RSS worker");
  await connection.ping();
  await pool.query("SELECT 1");
  await assertWaveformTools();
  const worker = new Worker<FeedJob>(
    queueName,
    async (job) => {
      const result = await processFeed(pool, job.data);
      process.stdout.write(
        `${JSON.stringify({ service: "rss-worker", jobId: job.id, feed: job.data.canonicalUrl, ...result })}\n`,
      );
      return result;
    },
    { connection, concurrency: 3, limiter: { max: 10, duration: 60_000 } },
  );
  worker.on("failed", (job, error) =>
    process.stderr.write(
      `${JSON.stringify({ service: "rss-worker", jobId: job?.id, error: error.message })}\n`,
    ),
  );
  worker.on("error", (error) =>
    process.stderr.write(`RSS worker error: ${error.message}\n`),
  );

  const waveformWorker = new Worker<{
    episodeId: string;
    audioUrl: string;
    durationSeconds: number | null;
  }>(
    waveformQueueName,
    async (job) => {
      const result = await processEpisodeWaveform(pool, job.data);
      process.stdout.write(
        `${JSON.stringify({ service: "waveform-worker", jobId: job.id, ...result })}\n`,
      );
      return result;
    },
    { connection, concurrency: 2, limiter: { max: 4, duration: 60_000 } },
  );
  waveformWorker.on("failed", (job, error) =>
    process.stderr.write(
      `${JSON.stringify({ service: "waveform-worker", jobId: job?.id, episodeId: job?.data.episodeId, error: error.message })}\n`,
    ),
  );
  waveformWorker.on("error", (error) =>
    process.stderr.write(`Waveform worker error: ${error.message}\n`),
  );

  const enqueuePendingWaveforms = async () => {
    const pending = await pool.query<{
      id: string;
      audioUrl: string;
      durationSeconds: number | null;
    }>(
      `SELECT "id", "audioUrl", "durationSeconds" FROM "episodes"
       WHERE "status" = 'PUBLISHED' AND "audioUrl" IS NOT NULL
         AND ("waveformPeaks" IS NULL OR "waveformAudioUrl" IS DISTINCT FROM "audioUrl")
       ORDER BY "createdAt" DESC LIMIT 250`,
    );
    for (const episode of pending.rows) {
      await waveformQueue.add("generate-waveform", episode, {
        jobId: waveformJobId(episode.id, episode.audioUrl),
        attempts: 4,
        backoff: { type: "exponential", delay: 60_000 },
        removeOnComplete: true,
        removeOnFail: true,
      });
    }
    return pending.rows.length;
  };
  const initialWaveformCount = await enqueuePendingWaveforms();
  waveformPoll = setInterval(() => {
    void enqueuePendingWaveforms().catch((error) =>
      process.stderr.write(
        `Waveform enqueue failed: ${error instanceof Error ? error.message : "unknown error"}\n`,
      ),
    );
  }, 5 * 60_000);

  const configured = feeds as Array<{
    url: string;
    canonicalUrl: string;
    enabled: boolean;
  }>;
  for (const feed of configured.filter((item) => item.enabled)) {
    await queue.add("sync-feed", feed, {
      jobId: `rss-${createHash("sha256").update(feed.canonicalUrl).digest("hex").slice(0, 32)}`,
      attempts: 5,
      backoff: { type: "exponential", delay: 30_000 },
      removeOnComplete: true,
      removeOnFail: 1000,
    });
    await queue.add("scheduled-sync", feed, {
      jobId: `rss-schedule-${createHash("sha256").update(feed.canonicalUrl).digest("hex").slice(0, 32)}`,
      repeat: { every: 6 * 60 * 60 * 1000 },
      attempts: 5,
      backoff: { type: "exponential", delay: 30_000 },
      removeOnComplete: 100,
      removeOnFail: 1000,
    });
  }
  process.stdout.write(
    `${JSON.stringify({ service: "worker", redis: "ready", rssFeeds: configured.filter((item) => item.enabled).length, concurrency: 3, waveformQueue: "ready", waveformsQueued: initialWaveformCount, waveformConcurrency: 2, ffmpegRequired: true })}\n`,
  );
  const shutdown = async () => {
    if (waveformPoll) clearInterval(waveformPoll);
    await Promise.all([worker.close(), waveformWorker.close()]);
    await Promise.all([queue.close(), waveformQueue.close()]);
    await pool.end();
    await connection.quit();
  };
  process.once("SIGINT", () => void shutdown());
  process.once("SIGTERM", () => void shutdown());
}
void main().catch(async (error) => {
  if (waveformPoll) clearInterval(waveformPoll);
  process.stderr.write(
    `Worker startup failed: ${error instanceof Error ? error.message : "unknown error"}\n`,
  );
  await Promise.all([queue.close(), waveformQueue.close()]).catch(
    () => undefined,
  );
  await pool.end().catch(() => undefined);
  await connection.quit().catch(() => undefined);
  process.exitCode = 1;
});
