import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("ioredis", () => {
  class MockRedis {
    static instances: MockRedis[] = [];
    status = "wait";
    failConnect = false;
    failPing = false;
    neverConnect = false;
    neverReady = false;
    neverPing = false;
    connectDelayMs = 0;
    connectCalls = 0;
    activeConnects = 0;
    maxConcurrentConnects = 0;
    retryStrategy: ((attempt: number) => number | null) | undefined;
    listeners = new Map<string, Array<(value?: unknown) => void>>();
    pendingConnectReject: ((error: Error) => void) | undefined;

    constructor(
      _url?: string,
      options?: { retryStrategy?: (attempt: number) => number | null },
    ) {
      MockRedis.instances.push(this);
      this.retryStrategy = options?.retryStrategy;
    }

    on(event: string, listener: (value?: unknown) => void) {
      const current = this.listeners.get(event) ?? [];
      current.push(listener);
      this.listeners.set(event, current);
      return this;
    }

    once(event: string, listener: (value?: unknown) => void) {
      return this.on(event, listener);
    }

    off(event: string, listener: (value?: unknown) => void) {
      const current = this.listeners.get(event) ?? [];
      this.listeners.set(
        event,
        current.filter((candidate) => candidate !== listener),
      );
      return this;
    }

    emit(event: string, value?: unknown) {
      for (const listener of this.listeners.get(event) ?? []) listener(value);
    }

    async connect() {
      this.connectCalls++;
      this.activeConnects++;
      this.maxConcurrentConnects = Math.max(
        this.maxConcurrentConnects,
        this.activeConnects,
      );
      try {
        if (this.neverConnect) {
          await new Promise<void>((_, reject) => {
            this.pendingConnectReject = reject;
          });
        }
        if (this.connectDelayMs)
          await new Promise((resolve) =>
            setTimeout(resolve, this.connectDelayMs),
          );
        if (this.failConnect) {
          this.status = "end";
          this.emit("end");
          throw new Error("connection unavailable");
        }
        if (this.neverReady) {
          this.status = "connect";
          return;
        }
        this.status = "ready";
        this.emit("ready");
      } finally {
        this.activeConnects--;
      }
    }

    async ping() {
      if (this.neverPing) return new Promise<string>(() => {});
      if (this.failPing || this.status !== "ready") {
        throw new Error("redis unavailable");
      }
      return "PONG";
    }

    async eval() {
      await this.ping();
      return [1, 60_000, 0, 0];
    }

    disconnect() {
      this.status = "end";
      this.pendingConnectReject?.(new Error("connection closed"));
      this.pendingConnectReject = undefined;
      this.emit("end");
    }
  }

  (MockRedis as typeof MockRedis & { reset: () => void }).reset = () => {
    MockRedis.instances.length = 0;
  };

  return { default: MockRedis };
});

import Redis from "ioredis";
import { RedisThrottlerStorage } from "./redis-throttler.storage";

type MockRedisInstance = {
  failConnect: boolean;
  failPing: boolean;
  neverConnect: boolean;
  neverReady: boolean;
  neverPing: boolean;
  connectDelayMs: number;
  connectCalls: number;
  maxConcurrentConnects: number;
  retryStrategy: ((attempt: number) => number | null) | undefined;
  listeners: Map<string, Array<(value?: unknown) => void>>;
  status: string;
  disconnect: () => void;
  emit: (event: string, value?: unknown) => void;
};

const getInstances = () =>
  (
    Redis as unknown as {
      instances: MockRedisInstance[];
    }
  ).instances;

describe("RedisThrottlerStorage lifecycle", () => {
  beforeEach(() => {
    getInstances().length = 0;
    process.env.REDIS_STARTUP_TIMEOUT_MS = "100";
    process.env.REDIS_RECOVERY_INTERVAL_MS = "5";
    process.env.REDIS_MAX_RECONNECT_ATTEMPTS = "2";
  });

  it("connects and becomes ready before startup completes", async () => {
    const storage = new RedisThrottlerStorage();
    await storage.onModuleInit();
    await expect(storage.ping()).resolves.toBe(true);
  });

  it("rejects startup while Redis is unavailable", async () => {
    const storage = new RedisThrottlerStorage();
    getInstances()[0].failConnect = true;
    await expect(storage.connectForStartup()).rejects.toThrow(
      "Redis throttling is unavailable",
    );
  });

  it("can connect successfully after an initial startup failure", async () => {
    const storage = new RedisThrottlerStorage();
    const redis = getInstances()[0];
    redis.failConnect = true;
    await expect(storage.connectForStartup()).rejects.toThrow();
    redis.failConnect = false;
    await storage.connectForStartup();
    await expect(storage.ping()).resolves.toBe(true);
  });

  it("handles disconnect and reconnect", async () => {
    const storage = new RedisThrottlerStorage();
    await storage.connectForStartup();
    const redis = getInstances()[0];
    redis.status = "end";
    await expect(storage.ping()).resolves.toBe(false);
    redis.emit("end");
    await vi.waitFor(async () => {
      await expect(storage.ping()).resolves.toBe(true);
    });
    expect(redis.connectCalls).toBe(2);
    await expect(
      storage.increment("test", 60_000, 100, 60_000, "default"),
    ).resolves.toMatchObject({ totalHits: 1, isBlocked: false });
  });

  it("applies one deadline to a stalled initial connection and removes listeners", async () => {
    process.env.REDIS_STARTUP_TIMEOUT_MS = "15";
    const storage = new RedisThrottlerStorage();
    const redis = getInstances()[0];
    redis.neverConnect = true;
    await expect(storage.connectForStartup()).rejects.toThrow(
      "deadline exceeded after 15ms",
    );
    expect(redis.status).toBe("end");
    expect(redis.listeners.get("ready")).toHaveLength(1);
    expect(redis.listeners.get("error")).toHaveLength(1);
  });

  it("times out if Redis connects but never becomes ready", async () => {
    process.env.REDIS_STARTUP_TIMEOUT_MS = "15";
    const storage = new RedisThrottlerStorage();
    const redis = getInstances()[0];
    redis.neverReady = true;
    await expect(storage.connectForStartup()).rejects.toThrow(
      "deadline exceeded after 15ms",
    );
    expect(redis.listeners.get("ready")).toHaveLength(1);
    expect(redis.listeners.get("error")).toHaveLength(1);
    expect(redis.listeners.get("end")).toHaveLength(1);
  });

  it("keeps a hanging ping inside the startup deadline", async () => {
    process.env.REDIS_STARTUP_TIMEOUT_MS = "15";
    const storage = new RedisThrottlerStorage();
    getInstances()[0].neverPing = true;
    await expect(storage.connectForStartup()).rejects.toThrow(
      "deadline exceeded after 15ms",
    );
  });

  it("uses the configured bounded reconnect backoff", () => {
    const storage = new RedisThrottlerStorage();
    void storage;
    const strategy = getInstances()[0].retryStrategy;
    expect(strategy?.(1)).toBe(250);
    expect(strategy?.(2)).toBe(500);
    expect(strategy?.(3)).toBeNull();
  });

  it("deduplicates automatic recovery attempts", async () => {
    const storage = new RedisThrottlerStorage();
    await storage.connectForStartup();
    const redis = getInstances()[0];
    redis.status = "end";
    redis.connectDelayMs = 20;
    redis.emit("end");
    redis.emit("end");
    await vi.waitFor(() => {
      expect(redis.connectCalls).toBe(2);
    });
    await vi.waitFor(async () => {
      await expect(storage.ping()).resolves.toBe(true);
    });
    expect(redis.maxConcurrentConnects).toBe(1);
  });

  it("does not start recovery after shutdown", async () => {
    const storage = new RedisThrottlerStorage();
    await storage.connectForStartup();
    const redis = getInstances()[0];
    redis.status = "end";
    redis.emit("end");
    await storage.onApplicationShutdown();
    await new Promise((resolve) => setTimeout(resolve, 15));
    expect(redis.connectCalls).toBe(1);
  });

  it("stops an active recovery connection during shutdown", async () => {
    const storage = new RedisThrottlerStorage();
    await storage.connectForStartup();
    const redis = getInstances()[0];
    redis.neverConnect = true;
    redis.status = "end";
    redis.emit("end");
    await vi.waitFor(() => {
      expect(redis.connectCalls).toBe(2);
    });
    await storage.onApplicationShutdown();
    await new Promise((resolve) => setTimeout(resolve, 15));
    expect(redis.connectCalls).toBe(2);
    await expect(storage.connectForStartup()).rejects.toThrow(
      "Redis throttler is shutting down",
    );
  });

  it("closes a pending startup connection during shutdown", async () => {
    const storage = new RedisThrottlerStorage();
    const redis = getInstances()[0];
    redis.neverConnect = true;
    const startup = storage.connectForStartup();
    await storage.onApplicationShutdown();
    await expect(startup).rejects.toThrow("Redis throttling is unavailable");
    expect(redis.status).toBe("end");
  });

  it("deduplicates concurrent initial connection waits", async () => {
    const storage = new RedisThrottlerStorage();
    await Promise.all([
      storage.connectForStartup(),
      storage.connectForStartup(),
      storage.connectForStartup(),
    ]);
    await expect(storage.ping()).resolves.toBe(true);
  });

  it("does not permit throttled increments while Redis is unavailable", async () => {
    const storage = new RedisThrottlerStorage();
    await storage.connectForStartup();
    getInstances()[0].failPing = true;
    await expect(
      storage.increment("test", 60_000, 100, 60_000, "default"),
    ).rejects.toThrow("redis unavailable");
  });

  it("creates independent lifecycle state across repeated instances", async () => {
    for (let index = 0; index < 20; index++) {
      const storage = new RedisThrottlerStorage();
      await storage.connectForStartup();
      await storage.onApplicationShutdown();
    }
    expect(getInstances()).toHaveLength(20);
  });
});
