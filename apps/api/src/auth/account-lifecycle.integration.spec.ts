import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import cookieParser from "cookie-parser";
import IORedis from "ioredis";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { ValidationPipe } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { verify } from "argon2";
import { AppModule } from "../modules/app.module";
import { PrismaService } from "../database/prisma.service";
import { RedisThrottlerStorage } from "../common/security/redis-throttler.storage";
import { sha256 } from "../common/security/crypto";

const integrationEnabled =
  process.env.RUN_POSTGRES_INTEGRATION === "true" &&
  Boolean(process.env.DATABASE_URL);

type AuthSession = {
  accessToken: string;
  userId: string;
  refreshCookie: string;
  csrfCookie: string;
};

describe.skipIf(!integrationEnabled)(
  "PostgreSQL and HTTP account lifecycle integration",
  () => {
    let app: NestExpressApplication;
    let prisma: PrismaService;
    let redis: RedisThrottlerStorage;
    let baseUrl: string;
    const trackedEmails = new Set<string>();
    const trackedUserIds = new Set<string>();

    beforeAll(async () => {
      process.env.NODE_ENV = "test";
      process.env.JWT_ACCESS_SECRET =
        "integration-access-secret-32-bytes-minimum";
      process.env.IP_HASH_SECRET = "integration-ip-secret-32-bytes-minimum";
      process.env.WEB_ORIGIN = "http://localhost:3000";
      process.env.REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6390";
      process.env.EMAIL_PROVIDER = "development";
      process.env.EMAIL_RESEND_COOLDOWN_SECONDS = "0";
      const redisCleaner = new IORedis(process.env.REDIS_URL);
      await redisCleaner.flushdb();
      await redisCleaner.quit();

      app = await NestFactory.create<NestExpressApplication>(AppModule, {
        logger: false,
      });
      app.use(cookieParser());
      app.set("trust proxy", true);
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
      if (prisma) {
        await prisma.auditLog.deleteMany({
          where: { actorUserId: { in: [...trackedUserIds] } },
        });
        await prisma.creatorOrganization.deleteMany({
          where: {
            ownerUserId: { in: [...trackedUserIds] },
          },
        });
        await prisma.user.deleteMany({
          where: { emailNormalized: { in: [...trackedEmails] } },
        });
      }
      await redis?.onApplicationShutdown();
      await app?.close();
    });

    function cookiePair(response: Response): {
      refreshCookie: string;
      csrfCookie: string;
    } {
      const setCookies =
        typeof response.headers.getSetCookie === "function"
          ? response.headers.getSetCookie()
          : (response.headers.get("set-cookie") ?? "")
              .split(/,(?=[^;,]+=)/)
              .filter(Boolean);
      const first = setCookies.find((value) =>
        value.startsWith("castaminofen_rt="),
      );
      const csrf = setCookies.find((value) =>
        value.startsWith("castaminofen_csrf="),
      );
      if (!first || !csrf)
        throw new Error(
          `Authentication cookies were not returned; headers=${JSON.stringify([...response.headers.entries()])}`,
        );
      return {
        refreshCookie: first.split(";")[0],
        csrfCookie: csrf.split(";")[0],
      };
    }

    async function registerUser(label: string): Promise<AuthSession> {
      const email = `${label}-${randomUUID()}@example.com`;
      trackedEmails.add(email.toLowerCase());
      const octets = randomUUID()
        .replace(/-/g, "")
        .slice(0, 6)
        .match(/.{2}/g)!
        .map((hex) => String((Number.parseInt(hex, 16) % 200) + 10));
      const response = await fetch(`${baseUrl}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
          "X-Forwarded-For": octets.join("."),
        },
        body: JSON.stringify({
          email,
          password: "IntegrationPassword123!",
          displayName: label,
          locale: "en",
        }),
      });
      expect(response.status).toBe(201);
      const payload = (await response.json()) as {
        accessToken: string;
        user?: { id: string };
      };
      const cookies = cookiePair(response as unknown as globalThis.Response);
      const user = await prisma.user.findUniqueOrThrow({
        where: { emailNormalized: email.toLowerCase() },
      });
      trackedUserIds.add(user.id);
      return {
        accessToken: payload.accessToken,
        userId: payload.user?.id ?? user.id,
        ...cookies,
      };
    }

    it("rotates refresh tokens, rejects the old token, and revokes the reused family", async () => {
      const session = await registerUser("refresh");
      const oldRefresh = session.refreshCookie;
      const csrf = session.csrfCookie.split("=")[1];

      const refresh = await fetch(`${baseUrl}/auth/refresh`, {
        method: "POST",
        headers: {
          Origin: "http://localhost:3000",
          Cookie: `${oldRefresh}; ${session.csrfCookie}`,
          "X-CSRF-Token": csrf,
        },
      });
      expect(refresh.status).toBe(201);
      const refreshSetCookies =
        typeof refresh.headers.getSetCookie === "function"
          ? refresh.headers.getSetCookie()
          : (refresh.headers.get("set-cookie") ?? "")
              .split(/,(?=[^;,]+=)/)
              .filter(Boolean);
      const rotatedRefresh = refreshSetCookies.find((value) =>
        value.startsWith("castaminofen_rt="),
      );
      if (!rotatedRefresh)
        throw new Error("Rotated refresh cookie was not returned");
      const rotatedCookies = {
        refreshCookie: rotatedRefresh.split(";")[0],
        csrfCookie: session.csrfCookie,
      };

      const persisted = await prisma.refreshToken.findMany({
        where: { session: { userId: session.userId } },
        include: { session: true },
        orderBy: { createdAt: "asc" },
      });
      expect(persisted).toHaveLength(2);
      expect(persisted[0].consumedAt).not.toBeNull();
      expect(persisted[1].consumedAt).toBeNull();

      const replay = await fetch(`${baseUrl}/auth/refresh`, {
        method: "POST",
        headers: {
          Origin: "http://localhost:3000",
          Cookie: `${oldRefresh}; ${rotatedCookies.csrfCookie}`,
          "X-CSRF-Token": rotatedCookies.csrfCookie.split("=")[1],
        },
      });
      expect(replay.status).toBe(401);
      const revoked = await prisma.accountSession.findFirst({
        where: { userId: session.userId },
      });
      expect(revoked?.revokedAt).not.toBeNull();
      expect(revoked?.revokeReason).toBe("refresh_reuse_detected");

      const invalid = await fetch(`${baseUrl}/auth/refresh`, {
        method: "POST",
        headers: {
          Origin: "http://localhost:3000",
          Cookie: `castaminofen_rt=random-token; ${rotatedCookies.csrfCookie}`,
          "X-CSRF-Token": rotatedCookies.csrfCookie.split("=")[1],
        },
      });
      expect(invalid.status).toBe(401);

      const activeSession = await prisma.accountSession.findFirst({
        where: { userId: session.userId },
      });
      const expiredRaw = `expired-${randomUUID()}-refresh`;
      await prisma.refreshToken.create({
        data: {
          sessionId: activeSession!.id,
          familyId: activeSession!.familyId,
          tokenHash: sha256(expiredRaw),
          expiresAt: new Date(Date.now() - 60_000),
        },
      });
      const expired = await fetch(`${baseUrl}/auth/refresh`, {
        method: "POST",
        headers: {
          Origin: "http://localhost:3000",
          Cookie: `castaminofen_rt=${expiredRaw}; ${rotatedCookies.csrfCookie}`,
          "X-CSRF-Token": rotatedCookies.csrfCookie.split("=")[1],
        },
      });
      expect(expired.status).toBe(401);
    });

    it("verifies email tokens with invalid, expired, resend and replay protection", async () => {
      const session = await registerUser("verification");
      const user = await prisma.user.findUniqueOrThrow({
        where: { id: session.userId },
      });
      expect(user.emailVerifiedAt).toBeNull();
      const latest = await prisma.emailVerificationToken.findFirst({
        where: { userId: session.userId, consumedAt: null },
        orderBy: { createdAt: "desc" },
      });
      expect(latest).not.toBeNull();
      await prisma.emailVerificationToken.update({
        where: { id: latest!.id },
        data: { createdAt: new Date(Date.now() - 120_000) },
      });

      const firstResend = await fetch(
        `${baseUrl}/auth/email/verification/request`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.accessToken}`,
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({ locale: "en" }),
        },
      );
      expect(firstResend.status).toBe(201);
      const latestReplacement = await prisma.emailVerificationToken.findFirst({
        where: { userId: session.userId, consumedAt: null },
        orderBy: { createdAt: "desc" },
      });
      expect(latestReplacement).not.toBeNull();
      process.env.EMAIL_RESEND_COOLDOWN_SECONDS = "60";
      const cooldownResend = await fetch(
        `${baseUrl}/auth/email/verification/request`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.accessToken}`,
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({ locale: "en" }),
        },
      );
      expect(cooldownResend.status).toBe(409);

      const rawToken = `verification-${randomUUID()}-with-entropy`;
      await prisma.emailVerificationToken.update({
        where: { id: latestReplacement!.id },
        data: { tokenHash: sha256(rawToken) },
      });
      const confirm = await fetch(
        `${baseUrl}/auth/email/verification/confirm`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({ token: rawToken }),
        },
      );
      expect(confirm.status).toBe(201);
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: session.userId } }))
          .emailVerifiedAt,
      ).not.toBeNull();

      const replay = await fetch(`${baseUrl}/auth/email/verification/confirm`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({ token: rawToken }),
      });
      expect(replay.status).toBe(409);

      const expiredRaw = `expired-verification-${randomUUID()}-token`;
      await prisma.emailVerificationToken.create({
        data: {
          userId: session.userId,
          tokenHash: sha256(expiredRaw),
          expiresAt: new Date(Date.now() - 60_000),
        },
      });
      const expired = await fetch(
        `${baseUrl}/auth/email/verification/confirm`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({ token: expiredRaw }),
        },
      );
      expect(expired.status).toBe(400);

      const invalid = await fetch(
        `${baseUrl}/auth/email/verification/confirm`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({ token: `invalid-${randomUUID()}-token` }),
        },
      );
      expect(invalid.status).toBe(404);
    });

    it("uses enumeration-safe password recovery and revokes old sessions", async () => {
      const session = await registerUser("password");
      const email = await prisma.user.findUniqueOrThrow({
        where: { id: session.userId },
      });

      const existing = await fetch(`${baseUrl}/auth/password/forgot`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({ email: email.email, locale: "en" }),
      });
      const missing = await fetch(`${baseUrl}/auth/password/forgot`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          email: `missing-${randomUUID()}@example.com`,
          locale: "en",
        }),
      });
      expect(existing.status).toBe(missing.status);
      expect(await existing.json()).toEqual(await missing.json());

      const resetRecord = await prisma.passwordResetToken.findFirst({
        where: { userId: session.userId, consumedAt: null },
        orderBy: { createdAt: "desc" },
      });
      expect(resetRecord).not.toBeNull();
      const rawReset = `reset-${randomUUID()}-with-entropy`;
      await prisma.passwordResetToken.update({
        where: { id: resetRecord!.id },
        data: { tokenHash: sha256(rawReset) },
      });

      const invalidReset = await fetch(`${baseUrl}/auth/password/reset`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          token: `invalid-reset-${randomUUID()}-token`,
          newPassword: "AnotherIntegrationPassword123!",
        }),
      });
      expect(invalidReset.status).toBe(400);

      const reset = await fetch(`${baseUrl}/auth/password/reset`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          token: rawReset,
          newPassword: "NewIntegrationPassword123!",
        }),
      });
      expect(reset.status).toBe(201);
      const persisted = await prisma.user.findUniqueOrThrow({
        where: { id: session.userId },
      });
      expect(
        await verify(persisted.passwordHash, "NewIntegrationPassword123!"),
      ).toBe(true);
      expect(
        await verify(persisted.passwordHash, "IntegrationPassword123!"),
      ).toBe(false);

      const sessions = await prisma.accountSession.findMany({
        where: { userId: session.userId },
      });
      expect(sessions.every((item) => item.revokedAt !== null)).toBe(true);

      const badOld = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          email: email.email,
          password: "IntegrationPassword123!",
        }),
      });
      expect(badOld.status).toBe(401);
      const goodNew = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          email: email.email,
          password: "NewIntegrationPassword123!",
        }),
      });
      expect(goodNew.status).toBe(201);

      const reuse = await fetch(`${baseUrl}/auth/password/reset`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          token: rawReset,
          newPassword: "AnotherIntegrationPassword123!",
        }),
      });
      expect(reuse.status).toBe(400);

      const expiredResetRaw = `expired-reset-${randomUUID()}-token`;
      await prisma.passwordResetToken.create({
        data: {
          userId: session.userId,
          tokenHash: sha256(expiredResetRaw),
          expiresAt: new Date(Date.now() - 60_000),
        },
      });
      const expiredReset = await fetch(`${baseUrl}/auth/password/reset`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          token: expiredResetRaw,
          newPassword: "AnotherIntegrationPassword123!",
        }),
      });
      expect(expiredReset.status).toBe(400);
    });

    it("supports invitation privacy, mismatch, revoke, replay and cross-creator boundaries", async () => {
      const ownerA = await registerUser("owner-a");
      const ownerB = await registerUser("owner-b");
      const invitee = await registerUser("invitee");
      const outsider = await registerUser("outsider");

      async function createOrganization(
        owner: AuthSession,
        label: string,
      ): Promise<{ id: string; slug: string }> {
        const slug = `${label}-${randomUUID().slice(0, 8)}`;
        const response = await fetch(`${baseUrl}/organizations`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${owner.accessToken}`,
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({ name: label, slug }),
        });
        expect(response.status).toBe(201);
        return (await response.json()) as { id: string; slug: string };
      }

      const orgA = await createOrganization(ownerA, "Creator A");
      const orgB = await createOrganization(ownerB, "Creator B");
      const inviteeEmail = await prisma.user.findUniqueOrThrow({
        where: { id: invitee.userId },
      });

      const unauthenticatedInvite = await fetch(
        `${baseUrl}/organizations/${orgA.id}/invitations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({
            email: `unauth-${randomUUID()}@example.com`,
            role: "EDITOR",
          }),
        },
      );
      expect(unauthenticatedInvite.status).toBe(401);

      const invite = await fetch(
        `${baseUrl}/organizations/${orgA.id}/invitations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${ownerA.accessToken}`,
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({
            email: inviteeEmail.email,
            role: "EDITOR",
          }),
        },
      );
      expect(invite.status).toBe(201);

      const invitation = await prisma.creatorInvitation.findFirst({
        where: {
          organizationId: orgA.id,
          emailNormalized: inviteeEmail.emailNormalized,
        },
      });
      expect(invitation).not.toBeNull();
      expect(invitation?.status).toBe("PENDING");
      const rawInvitation = `invitation-${randomUUID()}-with-entropy`;
      await prisma.creatorInvitation.update({
        where: { id: invitation!.id },
        data: { tokenHash: sha256(rawInvitation) },
      });

      const publicValidate = await fetch(
        `${baseUrl}/creator/invitations/validate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: rawInvitation }),
        },
      );
      expect(publicValidate.status).toBe(201);
      const publicPayload = await publicValidate.text();
      expect(publicPayload).not.toContain(inviteeEmail.email);

      const mismatch = await fetch(
        `${baseUrl}/organizations/invitations/accept`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${outsider.accessToken}`,
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({ token: rawInvitation }),
        },
      );
      expect(mismatch.status).toBe(403);

      const crossCreator = await fetch(
        `${baseUrl}/organizations/${orgB.id}/invitations`,
        {
          method: "GET",
          headers: { Authorization: `Bearer ${ownerA.accessToken}` },
        },
      );
      expect(crossCreator.status).toBe(403);

      await prisma.creatorInvitation.update({
        where: { id: invitation!.id },
        data: { expiresAt: new Date(Date.now() - 60_000) },
      });
      const expiredValidation = await fetch(
        `${baseUrl}/creator/invitations/validate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: rawInvitation }),
        },
      );
      expect(expiredValidation.status).toBe(404);

      await prisma.creatorInvitation.update({
        where: { id: invitation!.id },
        data: {
          status: "PENDING",
          expiresAt: new Date(Date.now() + 60_000),
        },
      });

      const revoked = await prisma.creatorInvitation.update({
        where: { id: invitation!.id },
        data: { status: "REVOKED", revokedAt: new Date() },
      });
      expect(revoked.status).toBe("REVOKED");
      const revokedAccept = await fetch(
        `${baseUrl}/organizations/invitations/accept`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${invitee.accessToken}`,
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({ token: rawInvitation }),
        },
      );
      expect(revokedAccept.status).toBe(404);
      const revokedResend = await fetch(
        `${baseUrl}/organizations/${orgA.id}/invitations/${invitation!.id}/resend`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${ownerA.accessToken}`,
            Origin: "http://localhost:3000",
          },
        },
      );
      expect(revokedResend.status).toBe(404);

      await prisma.creatorInvitation.update({
        where: { id: invitation!.id },
        data: {
          status: "PENDING",
          revokedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
        },
      });
      await prisma.creatorInvitation.update({
        where: { id: invitation!.id },
        data: { createdAt: new Date(Date.now() - 120_000) },
      });
      const resend = await fetch(
        `${baseUrl}/organizations/${orgA.id}/invitations/${invitation!.id}/resend`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${ownerA.accessToken}`,
            Origin: "http://localhost:3000",
          },
        },
      );
      expect(resend.status).toBe(201);
      await prisma.creatorInvitation.update({
        where: { id: invitation!.id },
        data: {
          tokenHash: sha256(rawInvitation),
          expiresAt: new Date(Date.now() + 60_000),
        },
      });
      const accept = await fetch(
        `${baseUrl}/organizations/invitations/accept`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${invitee.accessToken}`,
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({ token: rawInvitation }),
        },
      );
      expect(accept.status).toBe(201);
      const accepted = await prisma.creatorInvitation.findUnique({
        where: { id: invitation!.id },
      });
      expect(accepted?.status).toBe("ACCEPTED");
      const acceptedResend = await fetch(
        `${baseUrl}/organizations/${orgA.id}/invitations/${invitation!.id}/resend`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${ownerA.accessToken}`,
            Origin: "http://localhost:3000",
          },
        },
      );
      expect(acceptedResend.status).toBe(404);

      const replay = await fetch(
        `${baseUrl}/organizations/invitations/accept`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${invitee.accessToken}`,
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({ token: rawInvitation }),
        },
      );
      expect(replay.status).toBe(404);
    });

    it("enforces RBAC, organization isolation and membership removal", async () => {
      const ownerA = await registerUser("rbac-owner-a");
      const ownerB = await registerUser("rbac-owner-b");
      const editor = await registerUser("rbac-editor");

      async function createOrganization(
        owner: AuthSession,
        label: string,
      ): Promise<{ id: string }> {
        const slug = `${label}-${randomUUID().slice(0, 8)}`;
        const response = await fetch(`${baseUrl}/organizations`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${owner.accessToken}`,
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({ name: label, slug }),
        });
        expect(response.status).toBe(201);
        return (await response.json()) as { id: string };
      }

      const orgA = await createOrganization(ownerA, "RBAC A");
      const orgB = await createOrganization(ownerB, "RBAC B");
      const editorRole = await prisma.role.findUniqueOrThrow({
        where: { key_scope: { key: "EDITOR", scope: "ORGANIZATION" } },
      });
      await prisma.creatorMembership.create({
        data: {
          organizationId: orgA.id,
          userId: editor.userId,
          roleId: editorRole.id,
        },
      });

      const editorManage = await fetch(
        `${baseUrl}/organizations/${orgA.id}/invitations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${editor.accessToken}`,
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({
            email: `blocked-${randomUUID()}@example.com`,
            role: "EDITOR",
          }),
        },
      );
      expect(editorManage.status).toBe(403);

      const crossOrg = await fetch(
        `${baseUrl}/organizations/${orgB.id}/members`,
        {
          method: "GET",
          headers: { Authorization: `Bearer ${ownerA.accessToken}` },
        },
      );
      expect(crossOrg.status).toBe(403);

      const escalation = await fetch(
        `${baseUrl}/organizations/${orgA.id}/members/${editor.userId}/role`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${editor.accessToken}`,
            Origin: "http://localhost:3000",
          },
          body: JSON.stringify({ role: "OWNER" }),
        },
      );
      expect(escalation.status).toBe(403);

      const remove = await fetch(
        `${baseUrl}/organizations/${orgA.id}/members/${editor.userId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${ownerA.accessToken}`,
            Origin: "http://localhost:3000",
          },
        },
      );
      expect(remove.status).toBe(200);
      expect(
        await prisma.creatorMembership.findUnique({
          where: {
            organizationId_userId: {
              organizationId: orgA.id,
              userId: editor.userId,
            },
          },
        }),
      ).toBeNull();
      const lostAccess = await fetch(
        `${baseUrl}/organizations/${orgA.id}/members`,
        {
          method: "GET",
          headers: { Authorization: `Bearer ${editor.accessToken}` },
        },
      );
      expect(lostAccess.status).toBe(403);
    });
  },
);
