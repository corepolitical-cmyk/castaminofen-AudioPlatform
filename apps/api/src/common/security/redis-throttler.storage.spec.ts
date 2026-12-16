import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("ioredis", () => {
  class MockRedis {
    static instances: MockRedis[] = [];
    status = "wait";
    failConnect = false;
    failPing = false;
    listeners = new Map<string, Array<(value?: unknown) => void>>();

    constructor() {
      MockRedis.instances.push(this);
    }

    on(event: string, listener: (value?: unknown) => void) {
      const current = this.listeners.get(event) ?? [];
      current.push(listener);
      this.listeners.set(event, current);
      return this;
    }

    once(event: string, listener: (value?: unknown) => void) {
      const wrapped = (value?: unknown) => {
        this.off(event, wrapped);
        listener(value);
      };
      return this.on(event, wrapped);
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
      if (this.failConnect) throw new Error("connection unavailable");
      this.status = "ready";
      this.emit("ready");
    }

    async ping() {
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
      this.emit("end");
    }

    reconnect() {
      this.status = "ready";
      this.emit("ready");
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
  status: string;
  disconnect: () => void;
  reconnect: () => void;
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
    redis.reconnect();
    await expect(storage.ping()).resolves.toBe(true);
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
