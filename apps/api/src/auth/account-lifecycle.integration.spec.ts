import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { ValidationPipe } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../modules/app.module";
import { PrismaService } from "../database/prisma.service";
import { RedisThrottlerStorage } from "../common/security/redis-throttler.storage";

const integrationEnabled =
  process.env.RUN_POSTGRES_INTEGRATION === "true" &&
  Boolean(process.env.DATABASE_URL);

describe.skipIf(!integrationEnabled)(
  "PostgreSQL and HTTP account lifecycle integration",
  () => {
    let app: NestExpressApplication;
    let prisma: PrismaService;
    let baseUrl: string;
    let redis: RedisThrottlerStorage;
    const createdEmail = `integration-${randomUUID()}@example.com`;

    beforeAll(async () => {
      process.env.NODE_ENV = "test";
      process.env.JWT_ACCESS_SECRET =
        "integration-access-secret-32-bytes-minimum";
      process.env.IP_HASH_SECRET = "integration-ip-secret-32-bytes-minimum";
      process.env.WEB_ORIGIN = "http://localhost:3000";
      process.env.REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6390";
      process.env.EMAIL_PROVIDER = "development";

      app = await NestFactory.create<NestExpressApplication>(AppModule, {
        logger: false,
      });
      app.setGlobalPrefix("api/v1");
      app.useGlobalPipes(
        new ValidationPipe({ whitelist: true, transform: true }),
      );
      redis = app.get(RedisThrottlerStorage);
      await redis.connectForStartup();
      prisma = app.get(PrismaService);
      await app.listen(0, "127.0.0.1");
      const address = app.getHttpServer().address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${address.port}/api/v1`;
    });

    afterAll(async () => {
      await prisma?.user.deleteMany({
        where: { emailNormalized: createdEmail.toLowerCase() },
      });
      await redis?.onApplicationShutdown();
      await app?.close();
    });

    it("registers, persists, rejects duplicate, logs in, and rejects bad passwords", async () => {
      const registration = await fetch(`${baseUrl}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          email: createdEmail,
          password: "IntegrationPassword123!",
          displayName: "Integration User",
          locale: "en",
        }),
      });
      expect(registration.status).toBe(201);
      const persisted = await prisma.user.findUnique({
        where: { emailNormalized: createdEmail.toLowerCase() },
        include: { sessions: true },
      });
      expect(persisted).not.toBeNull();
      expect(persisted?.sessions.length).toBeGreaterThan(0);

      const duplicate = await fetch(`${baseUrl}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          email: createdEmail,
          password: "IntegrationPassword123!",
          displayName: "Integration User",
          locale: "en",
        }),
      });
      expect(duplicate.status).toBe(409);

      const login = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          email: createdEmail,
          password: "IntegrationPassword123!",
        }),
      });
      expect(login.status).toBe(201);

      const badLogin = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          email: createdEmail,
          password: "WrongPassword123!",
        }),
      });
      expect(badLogin.status).toBe(401);
    });
  },
);
