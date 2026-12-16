import Redis from "ioredis";
import { Injectable, type OnApplicationShutdown } from "@nestjs/common";
import type { ThrottlerStorage } from "@nestjs/throttler";
type RedisThrottlerRecord = {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
};

const INCREMENT_SCRIPT = `
local activeBlock = redis.call('EXISTS', KEYS[2])
local blockedMarker = redis.call('EXISTS', KEYS[3])
if activeBlock == 1 then
  local hits = tonumber(redis.call('GET', KEYS[1]) or '0')
  return { hits, math.max(0, redis.call('PTTL', KEYS[1])), 1, math.max(0, redis.call('PTTL', KEYS[2])) }
end
-- Once a block expires, reset the window and allow the next request, matching
-- Nest Throttler's block-reset behavior instead of extending the block forever.
if blockedMarker == 1 then
  redis.call('DEL', KEYS[3])
  redis.call('SET', KEYS[1], '1', 'PX', ARGV[1])
  return { 1, tonumber(ARGV[1]), 0, 0 }
end
local hits = redis.call('INCR', KEYS[1])
if hits == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
local ttl = redis.call('PTTL', KEYS[1])
if hits > tonumber(ARGV[2]) then
  redis.call('SET', KEYS[2], '1', 'PX', ARGV[3])
  redis.call('SET', KEYS[3], '1', 'PX', ARGV[1])
  return { hits, math.max(0, ttl), 1, math.max(0, redis.call('PTTL', KEYS[2])) }
end
return { hits, math.max(0, ttl), 0, 0 }
`;

/** Atomic, cross-instance throttler storage. Redis is required: no process-local fallback. */
@Injectable()
export class RedisThrottlerStorage
  implements ThrottlerStorage, OnApplicationShutdown
{
  private readonly redis: Redis;
  private ready = false;
  private startupPromise: Promise<void> | null = null;
  private readonly recoveryIntervalMs: number;
  private recoveryTimer: ReturnType<typeof setTimeout> | null = null;
  private recoveryInProgress = false;
  private hasConnectedOnce = false;
  private shuttingDown = false;

  constructor() {
    const maxReconnectAttempts = this.readPositiveInteger(
      "REDIS_MAX_RECONNECT_ATTEMPTS",
      10,
    );
    const startupTimeoutMs = this.readPositiveInteger(
      "REDIS_STARTUP_TIMEOUT_MS",
      10_000,
    );
    this.recoveryIntervalMs = this.readPositiveInteger(
      "REDIS_RECOVERY_INTERVAL_MS",
      5_000,
    );
    this.redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6390", {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      connectTimeout: startupTimeoutMs,
      retryStrategy: (attempt) => {
        if (attempt > maxReconnectAttempts) return null;
        return Math.min(attempt * 250, 2_000);
      },
    });
    this.redis.on("ready", () => {
      this.ready = true;
      this.clearRecoveryTimer();
    });
    this.redis.on("end", () => {
      this.ready = false;
      this.scheduleRecovery();
    });
    this.redis.on("close", () => {
      this.ready = false;
    });
    this.redis.on("reconnecting", () => {
      this.ready = false;
    });
    this.redis.on("error", (error) =>
      process.stderr.write(
        `${JSON.stringify({ service: "api-redis-throttler", error: error.message })}\n`,
      ),
    );
  }

  async onModuleInit(): Promise<void> {
    await this.connectForStartup();
  }

  async connectForStartup(): Promise<void> {
    if (this.shuttingDown) throw new Error("Redis throttler is shutting down");
    if (this.startupPromise) return this.startupPromise;
    this.startupPromise = (async () => {
      const startupTimeoutMs = this.readPositiveInteger(
        "REDIS_STARTUP_TIMEOUT_MS",
        10_000,
      );
      let timeout: ReturnType<typeof setTimeout> | undefined;
      let cleanupReadyListeners = () => {};
      try {
        const deadline = new Promise<never>((_, reject) => {
          timeout = setTimeout(() => {
            reject(
              new Error(
                `Redis startup deadline exceeded after ${startupTimeoutMs}ms`,
              ),
            );
          }, startupTimeoutMs);
        });
        const startup = (async () => {
          if (this.redis.status === "wait" || this.redis.status === "end")
            await this.redis.connect();
          if (this.redis.status !== "ready") {
            await new Promise<void>((resolve, reject) => {
              const cleanup = () => {
                this.redis.off("ready", onReady);
                this.redis.off("error", onError);
                this.redis.off("end", onEnd);
                cleanupReadyListeners = () => {};
              };
              const onReady = () => {
                cleanup();
                resolve();
              };
              const onError = (error: Error) => {
                cleanup();
                reject(error);
              };
              const onEnd = () => {
                cleanup();
                reject(
                  new Error("Redis connection ended before becoming ready"),
                );
              };
              cleanupReadyListeners = cleanup;
              this.redis.once("ready", onReady);
              this.redis.once("error", onError);
              this.redis.once("end", onEnd);
            });
          }
          await this.ensureReady();
        })();
        await Promise.race([startup, deadline]);
        this.hasConnectedOnce = true;
      } catch (error) {
        this.ready = false;
        cleanupReadyListeners();
        this.redis.disconnect(false);
        throw new Error(
          `Redis throttling is unavailable: ${error instanceof Error ? error.message : "connection failed"}`,
        );
      } finally {
        cleanupReadyListeners();
        if (timeout) clearTimeout(timeout);
      }
    })();
    try {
      await this.startupPromise;
    } catch (error) {
      this.startupPromise = null;
      throw error;
    }
  }

  private async ensureReady(): Promise<void> {
    if (this.redis.status !== "ready") throw new Error("Redis is not ready");
    const pong = await this.redis.ping();
    if (pong !== "PONG") throw new Error("Redis ping failed");
    this.ready = true;
  }

  private scheduleRecovery(): void {
    if (
      !this.hasConnectedOnce ||
      this.shuttingDown ||
      this.recoveryTimer ||
      this.recoveryInProgress
    )
      return;
    this.recoveryTimer = setTimeout(() => {
      this.recoveryTimer = null;
      void this.recoverConnection();
    }, this.recoveryIntervalMs);
  }

  private async recoverConnection(): Promise<void> {
    if (
      this.shuttingDown ||
      this.recoveryInProgress ||
      this.redis.status !== "end"
    )
      return;
    this.recoveryInProgress = true;
    try {
      await this.redis.connect();
      this.ready = this.isConnectionReady();
    } catch (error) {
      this.ready = false;
      if (!this.shuttingDown)
        process.stderr.write(
          `${JSON.stringify({
            service: "api-redis-throttler",
            recoveryError:
              error instanceof Error ? error.message : "connection failed",
          })}\n`,
        );
    } finally {
      this.recoveryInProgress = false;
      if (this.redis.status === "end") this.scheduleRecovery();
    }
  }

  private clearRecoveryTimer(): void {
    if (this.recoveryTimer) {
      clearTimeout(this.recoveryTimer);
      this.recoveryTimer = null;
    }
  }

  private isConnectionReady(): boolean {
    return this.redis.status === "ready";
  }

  private readPositiveInteger(name: string, fallback: number): number {
    const value = Number(process.env[name]);
    return Number.isInteger(value) && value > 0 ? value : fallback;
  }

  async ping(): Promise<boolean> {
    try {
      await this.ensureReady();
      return true;
    } catch {
      return false;
    }
  }

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<RedisThrottlerRecord> {
    await this.ensureReady();
    const safeTtl = Math.max(1, Math.trunc(ttl));
    const safeBlockDuration = Math.max(1, Math.trunc(blockDuration || ttl));
    const redisKey = `castaminofen:throttle:${throttlerName}:${key}`;
    const result = (await this.redis.eval(
      INCREMENT_SCRIPT,
      3,
      redisKey,
      `${redisKey}:blocked`,
      `${redisKey}:blocked-marker`,
      safeTtl,
      limit,
      safeBlockDuration,
    )) as [number, number, number, number];
    return {
      totalHits: Number(result[0]),
      timeToExpire: Math.ceil(Number(result[1]) / 1000),
      isBlocked: Number(result[2]) === 1,
      timeToBlockExpire: Math.ceil(Number(result[3]) / 1000),
    };
  }

  async onApplicationShutdown(): Promise<void> {
    this.shuttingDown = true;
    this.clearRecoveryTimer();
    this.ready = false;
    this.redis.disconnect(false);
  }
}
