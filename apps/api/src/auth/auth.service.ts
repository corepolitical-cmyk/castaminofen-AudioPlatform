import {
  Inject,
  ConflictException,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { JwtService } from "./jwt.service";
import { PrismaService } from "../database/prisma.service";
import {
  createOpaqueToken,
  hashIpAddress,
  sha256,
} from "../common/security/crypto";
import { argon2id, hash, verify } from "argon2";
import type { Request } from "express";
import type { ChangePasswordDto, LoginDto, RegisterDto } from "./auth.dto";
import type {
  ForgotPasswordDto,
  ResetPasswordDto,
  ValidatePasswordResetDto,
} from "./auth.dto";
import { AccountEmailService } from "../notifications/account-email.service";

const ACCESS_TTL_SECONDS = 10 * 60;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  private dummyPasswordHashPromise: Promise<string> | null = null;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(JwtService) private readonly jwt: JwtService,
    @Inject(AccountEmailService)
    private readonly accountEmail?: AccountEmailService,
  ) {}

  async register(input: RegisterDto, request: Request) {
    const emailNormalized = input.email.trim().toLowerCase();
    const passwordHash = await hash(input.password, {
      type: argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    const refreshToken = createOpaqueToken();
    const csrfToken = createOpaqueToken(32);
    const familyId = createOpaqueToken(24);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const verificationToken = createOpaqueToken();
    const verificationExpiresAt = new Date(
      Date.now() +
        this.readPositiveInteger("EMAIL_VERIFICATION_TTL_MINUTES", 60) *
          60 *
          1000,
    );
    const userAgent = request.headers["user-agent"]?.slice(0, 512) ?? null;
    const ipAddressHash = hashIpAddress(request.ip);
    try {
      const created = await this.prisma.$transaction(
        async (tx) => {
          const user = await tx.user.create({
            data: {
              email: input.email.trim(),
              emailNormalized,
              passwordHash,
              profile: {
                create: {
                  displayName: input.displayName.trim(),
                  locale: input.locale,
                },
              },
            },
            select: {
              id: true,
              email: true,
              emailVerifiedAt: true,
              createdAt: true,
              profile: { select: { displayName: true, locale: true } },
            },
          });
          const session = await tx.accountSession.create({
            data: {
              userId: user.id,
              familyId,
              userAgent,
              ipAddressHash,
              expiresAt,
              refreshTokens: {
                create: {
                  familyId,
                  tokenHash: sha256(refreshToken),
                  expiresAt,
                },
              },
            },
            select: { id: true, expiresAt: true },
          });
          await tx.auditLog.create({
            data: {
              actorUserId: user.id,
              action: "auth.register",
              targetType: "user",
              targetId: user.id,
              ipAddressHash,
            },
          });
          await tx.emailVerificationToken.create({
            data: {
              userId: user.id,
              tokenHash: sha256(verificationToken),
              expiresAt: verificationExpiresAt,
            },
          });
          return { user, session };
        },
        { isolationLevel: "Serializable" },
      );
      const result = {
        accessToken: await this.jwt.signAccessToken(
          created.user.id,
          created.session.id,
        ),
        refreshToken,
        csrfToken,
        expiresIn: ACCESS_TTL_SECONDS,
        sessionExpiresAt: created.session.expiresAt,
        user: created.user,
        emailVerificationRequired: true,
      };
      await this.sendVerificationEmail(
        created.user.id,
        created.user.email,
        created.user.profile?.displayName ?? created.user.email,
        input.locale,
        verificationToken,
      );
      return result;
    } catch (error) {
      if (this.isUniqueViolation(error))
        throw new ConflictException(
          "An account with this email already exists",
        );
      throw error;
    }
  }

  async login(input: LoginDto, request: Request) {
    const emailNormalized = input.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { emailNormalized },
      select: {
        id: true,
        email: true,
        emailVerifiedAt: true,
        passwordHash: true,
        status: true,
        deletedAt: true,
        profile: { select: { displayName: true, locale: true } },
      },
    });
    const hashToVerify =
      user?.passwordHash ?? (await this.getDummyPasswordHash());
    const valid = await verify(hashToVerify, input.password).catch(() => false);
    if (!user || !valid)
      throw new UnauthorizedException("Email or password is incorrect");
    if (user.status !== "ACTIVE" || user.deletedAt)
      throw new ForbiddenException("This account is unavailable");

    const refreshToken = createOpaqueToken();
    const csrfToken = createOpaqueToken(32);
    const familyId = createOpaqueToken(24);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const userAgent = request.headers["user-agent"]?.slice(0, 512) ?? null;
    const ipAddressHash = hashIpAddress(request.ip);
    const session = await this.prisma.$transaction(
      async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });
        const createdSession = await tx.accountSession.create({
          data: {
            userId: user.id,
            familyId,
            userAgent,
            ipAddressHash,
            expiresAt,
            refreshTokens: {
              create: { familyId, tokenHash: sha256(refreshToken), expiresAt },
            },
          },
          select: { id: true, expiresAt: true },
        });
        await tx.auditLog.create({
          data: {
            actorUserId: user.id,
            action: "auth.login",
            targetType: "user",
            targetId: user.id,
            ipAddressHash,
          },
        });
        return createdSession;
      },
      { isolationLevel: "Serializable" },
    );
    return {
      accessToken: await this.jwt.signAccessToken(user.id, session.id),
      refreshToken,
      csrfToken,
      expiresIn: ACCESS_TTL_SECONDS,
      sessionExpiresAt: session.expiresAt,
      user: {
        id: user.id,
        email: user.email,
        emailVerifiedAt: user.emailVerifiedAt,
        profile: user.profile
          ? {
              displayName: user.profile.displayName,
              locale: user.profile.locale,
            }
          : null,
      },
    };
  }

  async refresh(rawToken: string | undefined, request: Request) {
    if (!rawToken) throw new UnauthorizedException("Refresh session missing");
    const tokenHash = sha256(rawToken);
    const nextRawToken = createOpaqueToken();
    const nextHash = sha256(nextRawToken);
    const now = new Date();

    let result:
      | { kind: "invalid" | "reuse" }
      | { kind: "ok"; userId: string; sessionId: string; expiresAt: Date };
    try {
      result = await this.prisma.$transaction(
        async (tx) => {
          const token = await tx.refreshToken.findUnique({
            where: { tokenHash },
            include: { session: true },
          });
          if (!token) return { kind: "invalid" as const };
          if (
            token.consumedAt ||
            token.revokedAt ||
            token.expiresAt <= now ||
            token.session.revokedAt ||
            token.session.expiresAt <= now
          ) {
            if (token.consumedAt) {
              await tx.accountSession.updateMany({
                where: { familyId: token.familyId, revokedAt: null },
                data: {
                  revokedAt: now,
                  revokeReason: "refresh_reuse_detected",
                },
              });
              await tx.refreshToken.updateMany({
                where: { familyId: token.familyId, revokedAt: null },
                data: { revokedAt: now },
              });
              await tx.auditLog.create({
                data: {
                  actorUserId: token.session.userId,
                  action: "auth.refresh_reuse_detected",
                  targetType: "session",
                  targetId: token.sessionId,
                  ipAddressHash: hashIpAddress(request.ip),
                },
              });
              return { kind: "reuse" as const };
            }
            return { kind: "invalid" as const };
          }
          const claimed = await tx.refreshToken.updateMany({
            where: { id: token.id, consumedAt: null, revokedAt: null },
            data: { consumedAt: now },
          });
          if (claimed.count !== 1) {
            await tx.accountSession.updateMany({
              where: { familyId: token.familyId, revokedAt: null },
              data: { revokedAt: now, revokeReason: "refresh_race_detected" },
            });
            await tx.refreshToken.updateMany({
              where: { familyId: token.familyId, revokedAt: null },
              data: { revokedAt: now },
            });
            await tx.auditLog.create({
              data: {
                actorUserId: token.session.userId,
                action: "auth.refresh_reuse_detected",
                targetType: "session",
                targetId: token.sessionId,
                ipAddressHash: hashIpAddress(request.ip),
              },
            });
            return { kind: "reuse" as const };
          }
          const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
          const replacement = await tx.refreshToken.create({
            data: {
              sessionId: token.sessionId,
              familyId: token.familyId,
              tokenHash: nextHash,
              expiresAt,
            },
          });
          await tx.refreshToken.update({
            where: { id: token.id },
            data: { replacedById: replacement.id },
          });
          await tx.accountSession.update({
            where: { id: token.sessionId },
            data: { lastSeenAt: now, expiresAt },
          });
          await tx.auditLog.create({
            data: {
              actorUserId: token.session.userId,
              action: "auth.refresh",
              targetType: "session",
              targetId: token.sessionId,
              ipAddressHash: hashIpAddress(request.ip),
            },
          });
          return {
            kind: "ok" as const,
            userId: token.session.userId,
            sessionId: token.sessionId,
            expiresAt,
          };
        },
        { isolationLevel: "Serializable" },
      );
    } catch (error) {
      // Concurrent use of the same refresh token can surface as a serialization conflict.
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2034"
      ) {
        const replayed = await this.prisma.refreshToken.findUnique({
          where: { tokenHash },
          include: { session: { select: { userId: true } } },
        });
        if (replayed?.consumedAt) {
          const revokedAt = new Date();
          await this.prisma.$transaction([
            this.prisma.accountSession.updateMany({
              where: { familyId: replayed.familyId, revokedAt: null },
              data: { revokedAt, revokeReason: "refresh_race_detected" },
            }),
            this.prisma.refreshToken.updateMany({
              where: { familyId: replayed.familyId, revokedAt: null },
              data: { revokedAt },
            }),
            this.prisma.auditLog.create({
              data: {
                actorUserId: replayed.session.userId,
                action: "auth.refresh_reuse_detected",
                targetType: "session",
                targetId: replayed.sessionId,
                ipAddressHash: hashIpAddress(request.ip),
              },
            }),
          ]);
          throw new UnauthorizedException(
            "Refresh token reuse detected; sign in again",
          );
        }
      }
      throw error;
    }

    if (result.kind !== "ok")
      throw new UnauthorizedException(
        result.kind === "reuse"
          ? "Refresh token reuse detected; sign in again"
          : "Refresh session is invalid",
      );
    const accessToken = await this.jwt.signAccessToken(
      result.userId,
      result.sessionId,
    );
    return {
      accessToken,
      refreshToken: nextRawToken,
      expiresIn: ACCESS_TTL_SECONDS,
      sessionExpiresAt: result.expiresAt,
    };
  }

  async logout(rawToken: string | undefined, request: Request): Promise<void> {
    if (!rawToken) return;
    const token = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(rawToken) },
      include: { session: { select: { userId: true } } },
    });
    if (!token) return;
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.accountSession.updateMany({
        where: { id: token.sessionId, revokedAt: null },
        data: { revokedAt: now, revokeReason: "logout" },
      }),
      this.prisma.refreshToken.updateMany({
        where: { familyId: token.familyId, revokedAt: null },
        data: { revokedAt: now },
      }),
      this.prisma.auditLog.create({
        data: {
          actorUserId: token.session.userId,
          action: "auth.logout",
          targetType: "session",
          targetId: token.sessionId,
          ipAddressHash: hashIpAddress(request.ip),
        },
      }),
    ]);
  }

  async changePassword(
    userId: string,
    input: ChangePasswordDto,
    request: Request,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    if (
      !user ||
      !(await verify(user.passwordHash, input.currentPassword).catch(
        () => false,
      ))
    ) {
      throw new UnauthorizedException("Current password is incorrect");
    }
    const passwordHash = await hash(input.newPassword, {
      type: argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash, passwordChangedAt: new Date() },
      });
      await tx.accountSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date(), revokeReason: "password_changed" },
      });
      await tx.refreshToken.updateMany({
        where: { session: { is: { userId } }, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.passwordResetToken.updateMany({
        where: { userId, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: "auth.password_changed",
          targetType: "user",
          targetId: userId,
          ipAddressHash: hashIpAddress(request.ip),
        },
      });
    });
    return this.createSession(userId, request);
  }

  async requestEmailVerification(
    userId: string,
    locale: "en" | "fa",
    request: Request,
  ) {
    const now = new Date();
    const cooldownSeconds = this.readPositiveInteger(
      "EMAIL_RESEND_COOLDOWN_SECONDS",
      60,
    );
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        emailVerifiedAt: true,
        status: true,
        deletedAt: true,
        profile: { select: { displayName: true } },
      },
    });
    if (!user || user.status !== "ACTIVE" || user.deletedAt)
      throw new UnauthorizedException("Account unavailable");
    if (user.emailVerifiedAt)
      return { success: true, emailVerified: true, cooldownSeconds: 0 };

    const latest = await this.prisma.emailVerificationToken.findFirst({
      where: { userId, consumedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: "desc" },
    });
    if (
      latest &&
      latest.createdAt.getTime() + cooldownSeconds * 1000 > now.getTime()
    ) {
      throw new ConflictException(
        `Please wait ${cooldownSeconds} seconds before requesting another email`,
      );
    }

    const rawToken = createOpaqueToken();
    const expiresAt = new Date(
      now.getTime() +
        this.readPositiveInteger("EMAIL_VERIFICATION_TTL_MINUTES", 60) *
          60 *
          1000,
    );
    await this.prisma.$transaction(
      async (tx) => {
        await tx.emailVerificationToken.updateMany({
          where: { userId, consumedAt: null },
          data: { consumedAt: now },
        });
        await tx.emailVerificationToken.create({
          data: { userId, tokenHash: sha256(rawToken), expiresAt },
        });
        await tx.auditLog.create({
          data: {
            actorUserId: userId,
            action: "auth.email_verification_requested",
            targetType: "user",
            targetId: userId,
            ipAddressHash: hashIpAddress(request.ip),
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
    await this.sendVerificationEmail(
      userId,
      user.email,
      user.profile?.displayName ?? user.email,
      locale,
      rawToken,
    );
    return { success: true, emailVerified: false, cooldownSeconds };
  }

  async confirmEmailVerification(rawToken: string, request: Request) {
    const now = new Date();
    const token = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash: sha256(rawToken) },
      include: { user: { select: { id: true, emailVerifiedAt: true } } },
    });
    if (!token) throw new NotFoundException("Verification link is invalid");
    if (token.user.emailVerifiedAt)
      return { success: true, alreadyVerified: true };
    if (token.consumedAt)
      throw new ConflictException("Verification link has already been used");
    if (token.expiresAt <= now)
      throw new BadRequestException("Verification link has expired");

    try {
      await this.prisma.$transaction(
        async (tx) => {
          const consumed = await tx.emailVerificationToken.updateMany({
            where: {
              id: token.id,
              consumedAt: null,
              expiresAt: { gt: now },
            },
            data: { consumedAt: now },
          });
          if (consumed.count !== 1)
            throw new ConflictException(
              "Verification link has already been used",
            );
          await tx.user.update({
            where: { id: token.userId },
            data: { emailVerifiedAt: now },
          });
          await tx.emailVerificationToken.updateMany({
            where: {
              userId: token.userId,
              consumedAt: null,
              id: { not: token.id },
            },
            data: { consumedAt: now },
          });
          await tx.auditLog.create({
            data: {
              actorUserId: token.userId,
              action: "auth.email_verified",
              targetType: "user",
              targetId: token.userId,
              ipAddressHash: hashIpAddress(request.ip),
            },
          });
        },
        { isolationLevel: "Serializable" },
      );
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2034"
      )
        throw new ConflictException("Verification link has already been used");
      throw error;
    }
    return { success: true, alreadyVerified: false };
  }

  async forgotPassword(input: ForgotPasswordDto, request: Request) {
    const generic = {
      success: true,
      message:
        "If an eligible account exists, password reset instructions were sent",
    };
    const emailNormalized = input.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { emailNormalized },
      select: { id: true, email: true, status: true, deletedAt: true },
    });
    if (!user || user.status !== "ACTIVE" || user.deletedAt) return generic;

    const now = new Date();
    const cooldownSeconds = this.readPositiveInteger(
      "EMAIL_RESEND_COOLDOWN_SECONDS",
      60,
    );
    const latest = await this.prisma.passwordResetToken.findFirst({
      where: { userId: user.id, consumedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: "desc" },
    });
    if (
      latest &&
      latest.createdAt.getTime() + cooldownSeconds * 1000 > now.getTime()
    )
      return generic;

    const rawToken = createOpaqueToken();
    const expiresAt = new Date(
      now.getTime() +
        this.readPositiveInteger("PASSWORD_RESET_TTL_MINUTES", 30) * 60 * 1000,
    );
    await this.prisma.$transaction(
      async (tx) => {
        await tx.passwordResetToken.updateMany({
          where: { userId: user.id, consumedAt: null },
          data: { consumedAt: now },
        });
        await tx.passwordResetToken.create({
          data: { userId: user.id, tokenHash: sha256(rawToken), expiresAt },
        });
        await tx.auditLog.create({
          data: {
            actorUserId: user.id,
            action: "auth.password_reset_requested",
            targetType: "user",
            targetId: user.id,
            ipAddressHash: hashIpAddress(request.ip),
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
    await this.sendPasswordResetEmail(
      user.email,
      input.locale ?? "en",
      rawToken,
    );
    return generic;
  }

  async validatePasswordReset(input: ValidatePasswordResetDto) {
    const now = new Date();
    const token = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: sha256(input.token) },
      select: { id: true, expiresAt: true, consumedAt: true },
    });
    if (!token || token.consumedAt)
      throw new BadRequestException(
        "Reset link is invalid or has already been used",
      );
    if (token.expiresAt <= now)
      throw new BadRequestException("Reset link has expired");
    return { valid: true };
  }

  async resetPassword(input: ResetPasswordDto, request: Request) {
    const now = new Date();
    const token = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: sha256(input.token) },
      select: { id: true, userId: true, expiresAt: true, consumedAt: true },
    });
    if (!token || token.consumedAt)
      throw new BadRequestException(
        "Reset link is invalid or has already been used",
      );
    if (token.expiresAt <= now)
      throw new BadRequestException("Reset link has expired");

    const passwordHash = await hash(input.newPassword, {
      type: argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    try {
      await this.prisma.$transaction(
        async (tx) => {
          const consumed = await tx.passwordResetToken.updateMany({
            where: { id: token.id, consumedAt: null, expiresAt: { gt: now } },
            data: { consumedAt: now },
          });
          if (consumed.count !== 1)
            throw new ConflictException("Reset link has already been used");
          await tx.user.update({
            where: { id: token.userId },
            data: { passwordHash, passwordChangedAt: now },
          });
          await tx.passwordResetToken.updateMany({
            where: { userId: token.userId, consumedAt: null },
            data: { consumedAt: now },
          });
          await tx.accountSession.updateMany({
            where: { userId: token.userId, revokedAt: null },
            data: { revokedAt: now, revokeReason: "password_reset" },
          });
          await tx.refreshToken.updateMany({
            where: {
              session: { is: { userId: token.userId } },
              revokedAt: null,
            },
            data: { revokedAt: now },
          });
          await tx.auditLog.create({
            data: {
              actorUserId: token.userId,
              action: "auth.password_reset_completed",
              targetType: "user",
              targetId: token.userId,
              ipAddressHash: hashIpAddress(request.ip),
            },
          });
        },
        { isolationLevel: "Serializable" },
      );
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2034"
      )
        throw new ConflictException("Reset link has already been used");
      throw error;
    }
    return { success: true };
  }

  async listSessions(userId: string, currentSessionId: string) {
    const sessions = await this.prisma.accountSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastSeenAt: "desc" },
      select: {
        id: true,
        userAgent: true,
        createdAt: true,
        lastSeenAt: true,
        expiresAt: true,
      },
    });
    return sessions.map((session) => ({
      ...session,
      isCurrent: session.id === currentSessionId,
    }));
  }

  async revokeSession(
    userId: string,
    sessionId: string,
    currentSessionId: string,
  ) {
    const session = await this.prisma.accountSession.findFirst({
      where: { id: sessionId, userId, revokedAt: null },
    });
    if (!session) throw new NotFoundException("Session not found");
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.accountSession.update({
        where: { id: sessionId },
        data: { revokedAt: now, revokeReason: "user_revoked" },
      }),
      this.prisma.refreshToken.updateMany({
        where: { sessionId, revokedAt: null },
        data: { revokedAt: now },
      }),
      this.prisma.auditLog.create({
        data: {
          actorUserId: userId,
          action: "auth.session_revoked",
          targetType: "session",
          targetId: sessionId,
        },
      }),
    ]);
    return { revoked: true, currentSession: sessionId === currentSessionId };
  }

  async getCurrentUser(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, status: "ACTIVE", deletedAt: null },
      select: {
        id: true,
        email: true,
        emailVerifiedAt: true,
        createdAt: true,
        profile: {
          select: {
            displayName: true,
            handle: true,
            bio: true,
            locale: true,
            timezone: true,
          },
        },
        globalRoles: {
          include: { role: { select: { key: true, name: true } } },
        },
        memberships: {
          where: {
            organization: { is: { status: "ACTIVE", deletedAt: null } },
          },
          include: {
            role: { select: { key: true, name: true } },
            organization: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    });
    if (!user) throw new UnauthorizedException("Account unavailable");
    return {
      id: user.id,
      email: user.email,
      emailVerifiedAt: user.emailVerifiedAt,
      createdAt: user.createdAt,
      profile: user.profile,
      globalRoles: user.globalRoles.map((item) => item.role),
      organizations: user.memberships.map((item) => ({
        ...item.organization,
        role: item.role,
      })),
    };
  }

  private async createSession(userId: string, request: Request) {
    const rawRefreshToken = createOpaqueToken();
    const csrfToken = createOpaqueToken(32);
    const familyId = createOpaqueToken(24);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const userAgent = request.headers["user-agent"]?.slice(0, 512) ?? null;
    const ipAddressHash = hashIpAddress(request.ip);
    const session = await this.prisma.accountSession.create({
      data: {
        userId,
        familyId,
        userAgent,
        ipAddressHash,
        expiresAt,
        refreshTokens: {
          create: { familyId, tokenHash: sha256(rawRefreshToken), expiresAt },
        },
      },
      select: { id: true, expiresAt: true },
    });
    return {
      accessToken: await this.jwt.signAccessToken(userId, session.id),
      refreshToken: rawRefreshToken,
      csrfToken,
      expiresIn: ACCESS_TTL_SECONDS,
      sessionExpiresAt: session.expiresAt,
    };
  }

  private getDummyPasswordHash(): Promise<string> {
    this.dummyPasswordHashPromise ??= hash(
      "castaminofen-dummy-auth-credential-never-used",
      {
        type: argon2id,
        memoryCost: 19456,
        timeCost: 2,
        parallelism: 1,
      },
    );
    return this.dummyPasswordHashPromise;
  }

  private async sendVerificationEmail(
    userId: string,
    email: string,
    displayName: string,
    locale: "en" | "fa",
    rawToken: string,
  ): Promise<void> {
    if (!this.accountEmail) return;
    const ttl = this.readPositiveInteger("EMAIL_VERIFICATION_TTL_MINUTES", 60);
    const base = (
      process.env.EMAIL_PUBLIC_BASE_URL ??
      process.env.WEB_ORIGIN?.split(",")[0] ??
      "http://localhost:3000"
    ).replace(/\/$/, "");
    try {
      await this.accountEmail.send({
        kind: "verification",
        to: email,
        locale,
        displayName,
        url: `${base}/${locale}/verify-email?token=${encodeURIComponent(rawToken)}`,
        expiresMinutes: ttl,
      });
    } catch (error) {
      process.stderr.write(
        `${JSON.stringify({
          service: "auth-email",
          event: "verification_delivery_failed",
          userId,
          error: error instanceof Error ? error.message : "unknown",
        })}\n`,
      );
    }
  }

  private async sendPasswordResetEmail(
    email: string,
    locale: "en" | "fa",
    rawToken: string,
  ): Promise<void> {
    if (!this.accountEmail) return;
    const ttl = this.readPositiveInteger("PASSWORD_RESET_TTL_MINUTES", 30);
    const base = (
      process.env.EMAIL_PUBLIC_BASE_URL ??
      process.env.WEB_ORIGIN?.split(",")[0] ??
      "http://localhost:3000"
    ).replace(/\/$/, "");
    try {
      await this.accountEmail.send({
        kind: "password_reset",
        to: email,
        locale,
        url: `${base}/${locale}/reset-password?token=${encodeURIComponent(rawToken)}`,
        expiresMinutes: ttl,
      });
    } catch (error) {
      process.stderr.write(
        `${JSON.stringify({
          service: "auth-email",
          event: "password_reset_delivery_failed",
          error: error instanceof Error ? error.message : "unknown",
        })}\n`,
      );
    }
  }

  private readPositiveInteger(name: string, fallback: number): number {
    const value = Number(process.env[name]);
    return Number.isInteger(value) && value > 0 ? value : fallback;
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    );
  }
}
