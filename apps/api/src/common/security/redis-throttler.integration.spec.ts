import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { promisify } from "node:util";
import { afterEach, describe, expect, it, vi } from "vitest";
import type Redis from "ioredis";
import { RedisThrottlerStorage } from "./redis-throttler.storage";

const execFileAsync = promisify(execFile);
const integrationEnabled = process.env.RUN_REDIS_INTEGRATION === "true";

async function findAvailablePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Could not allocate a local TCP port");
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  return address.port;
}

describe.skipIf(!integrationEnabled)(
  "RedisThrottlerStorage Redis integration",
  () => {
    const containers: string[] = [];
    const storages: RedisThrottlerStorage[] = [];
    const originalEnvironment = {
      REDIS_URL: process.env.REDIS_URL,
      REDIS_STARTUP_TIMEOUT_MS: process.env.REDIS_STARTUP_TIMEOUT_MS,
      REDIS_MAX_RECONNECT_ATTEMPTS: process.env.REDIS_MAX_RECONNECT_ATTEMPTS,
      REDIS_RECOVERY_INTERVAL_MS: process.env.REDIS_RECOVERY_INTERVAL_MS,
    };

    afterEach(async () => {
      await Promise.all(
        storages.map((storage) => storage.onApplicationShutdown()),
      );
      storages.length = 0;
      await Promise.all(
        containers.map((container) =>
          execFileAsync("docker", ["rm", "-f", container]),
        ),
      );
      containers.length = 0;
      for (const [name, value] of Object.entries(originalEnvironment)) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    });

    it("recovers after real ioredis retries are exhausted and resumes atomic limiting", async () => {
      const container = `api-redis-test-${randomUUID()}`;
      const port = await findAvailablePort();
      await execFileAsync("docker", [
        "run",
        "-d",
        "--name",
        container,
        "-p",
        `127.0.0.1:${port}:6379`,
        "redis:7-alpine",
      ]);
      containers.push(container);
      expect(port).toBeGreaterThan(0);
      await vi.waitFor(
        async () => {
          const { stdout } = await execFileAsync("docker", [
            "exec",
            container,
            "redis-cli",
            "ping",
          ]);
          expect(stdout.trim()).toBe("PONG");
        },
        { timeout: 10_000, interval: 100 },
      );

      process.env.REDIS_URL = `redis://127.0.0.1:${port}`;
      process.env.REDIS_STARTUP_TIMEOUT_MS = "5000";
      process.env.REDIS_MAX_RECONNECT_ATTEMPTS = "1";
      process.env.REDIS_RECOVERY_INTERVAL_MS = "1000";
      const storage = new RedisThrottlerStorage();
      storages.push(storage);
      await storage.connectForStartup();
      const client = Reflect.get(storage, "redis") as Redis;
      const throttlerName = `integration-${randomUUID()}`;
      const first = await storage.increment(
        "recovery",
        60_000,
        1,
        60_000,
        throttlerName,
      );
      expect(first).toMatchObject({ totalHits: 1, isBlocked: false });

      await execFileAsync("docker", ["stop", "--time", "1", container]);
      await vi.waitFor(() => expect(client.status).toBe("end"), {
        timeout: 8000,
        interval: 25,
      });
      await expect(
        storage.increment("recovery", 60_000, 1, 60_000, throttlerName),
      ).rejects.toThrow("Redis is not ready");

      await execFileAsync("docker", ["start", container]);
      await vi.waitFor(() => expect(client.status).toBe("ready"), {
        timeout: 10_000,
        interval: 50,
      });
      await expect(storage.ping()).resolves.toBe(true);

      const afterRecovery = await storage.increment(
        "recovery",
        60_000,
        1,
        60_000,
        throttlerName,
      );
      expect(afterRecovery).toMatchObject({ totalHits: 2, isBlocked: true });

      const recoveredFirst = await storage.increment(
        "fresh-after-recovery",
        60_000,
        1,
        60_000,
        throttlerName,
      );
      const recoveredSecond = await storage.increment(
        "fresh-after-recovery",
        60_000,
        1,
        60_000,
        throttlerName,
      );
      expect(recoveredFirst).toMatchObject({ totalHits: 1, isBlocked: false });
      expect(recoveredSecond).toMatchObject({ totalHits: 2, isBlocked: true });
    }, 30_000);
  },
);
