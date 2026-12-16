import "reflect-metadata";
import {
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HealthController } from "./health.controller";

describe("HealthController readiness", () => {
  const queryRaw = vi.fn();
  const redisPing = vi.fn();
  const storageCheck = vi.fn();
  let controller: HealthController;

  beforeEach(() => {
    vi.resetAllMocks();
    delete process.env.API_METRICS_TOKEN;
    queryRaw.mockResolvedValue([{ result: 1 }]);
    redisPing.mockResolvedValue(true);
    storageCheck.mockResolvedValue(true);
    controller = new HealthController(
      { $queryRaw: queryRaw } as never,
      { ping: redisPing } as never,
      { checkConnectivity: storageCheck } as never,
    );
  });

  it("keeps liveness independent of Redis, database, and object storage", async () => {
    queryRaw.mockRejectedValueOnce(new Error("database unavailable"));
    redisPing.mockRejectedValueOnce(new Error("redis unavailable"));
    storageCheck.mockRejectedValueOnce(new Error("storage unavailable"));
    expect(controller.live()).toMatchObject({ status: "ok" });
    expect(queryRaw).not.toHaveBeenCalled();
    expect(redisPing).not.toHaveBeenCalled();
    expect(storageCheck).not.toHaveBeenCalled();
  });

  it("skips the global throttler only for liveness and readiness", () => {
    expect(
      Reflect.getMetadata(
        "THROTTLER:SKIPdefault",
        HealthController.prototype.live,
      ),
    ).toBe(true);
    expect(
      Reflect.getMetadata(
        "THROTTLER:SKIPdefault",
        HealthController.prototype.ready,
      ),
    ).toBe(true);
    expect(
      Reflect.getMetadata(
        "THROTTLER:SKIPdefault",
        HealthController.prototype.metrics,
      ),
    ).toBeUndefined();
  });

  it("keeps metrics disabled without a configured token", () => {
    expect(() =>
      controller.metrics({
        header: vi.fn().mockReturnValue(undefined),
      } as never),
    ).toThrow(NotFoundException);
  });

  it("rejects metrics requests with an invalid token", () => {
    process.env.API_METRICS_TOKEN = "a".repeat(32);
    expect(() =>
      controller.metrics({
        header: vi.fn().mockReturnValue("incorrect"),
      } as never),
    ).toThrow(UnauthorizedException);
  });

  it("serves metrics only with the configured token", () => {
    process.env.API_METRICS_TOKEN = "a".repeat(32);
    expect(
      controller.metrics({
        header: vi.fn().mockReturnValue("a".repeat(32)),
      } as never).service,
    ).toBe("api");
  });

  it("reports ready only when database, Redis and object storage are healthy", async () => {
    const result = await controller.ready();
    expect(result.status).toBe("ready");
    expect(result.checks).toEqual({
      database: "ok",
      redis: "ok",
      objectStorage: "ok",
    });
    expect(queryRaw).toHaveBeenCalledOnce();
    expect(redisPing).toHaveBeenCalledOnce();
    expect(storageCheck).toHaveBeenCalledOnce();
  });

  it("fails readiness when object storage is unavailable", async () => {
    storageCheck.mockRejectedValueOnce(new Error("bucket unavailable"));
    await expect(controller.ready()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it("fails readiness when Redis is unavailable", async () => {
    redisPing.mockRejectedValueOnce(new Error("redis unavailable"));
    await expect(controller.ready()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it("fails readiness when Redis ping reports not ready", async () => {
    redisPing.mockResolvedValueOnce(false);
    await expect(controller.ready()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it("fails readiness when PostgreSQL is unavailable", async () => {
    queryRaw.mockRejectedValueOnce(new Error("database unavailable"));
    await expect(controller.ready()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
