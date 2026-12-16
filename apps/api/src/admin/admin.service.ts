import {
  Inject,
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";

@Injectable()
export class AdminService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}
  async getAdminIdentity(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, status: "ACTIVE", deletedAt: null },
      select: {
        id: true,
        email: true,
        profile: { select: { displayName: true, handle: true } },
        globalRoles: {
          where: { role: { is: { scope: "GLOBAL" } } },
          select: { role: { select: { key: true, name: true } } },
        },
      },
    });
    if (!user) throw new NotFoundException("Administrator account not found");
    return {
      id: user.id,
      email: user.email,
      profile: user.profile,
      roles: user.globalRoles.map((assignment) => assignment.role.key),
    };
  }
  async overview() {
    const [
      users,
      activeUsers,
      podcasts,
      publishedPodcasts,
      episodes,
      publishedEpisodes,
      pendingReports,
      organizations,
      recentUsers,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { status: "ACTIVE", deletedAt: null } }),
      this.prisma.podcast.count({ where: { deletedAt: null } }),
      this.prisma.podcast.count({
        where: { status: "PUBLISHED", deletedAt: null },
      }),
      this.prisma.episode.count(),
      this.prisma.episode.count({ where: { status: "PUBLISHED" } }),
      this.prisma.moderationReport.count({
        where: { status: { in: ["PENDING", "REVIEWING"] } },
      }),
      this.prisma.creatorOrganization.count({ where: { deletedAt: null } }),
      this.prisma.user.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 6,
        select: {
          id: true,
          email: true,
          status: true,
          createdAt: true,
          profile: { select: { displayName: true, handle: true } },
        },
      }),
    ]);
    return {
      counts: {
        users,
        activeUsers,
        podcasts,
        publishedPodcasts,
        episodes,
        publishedEpisodes,
        pendingReports,
        organizations,
      },
      recentUsers,
    };
  }
  async listUsers(page = 1, query?: string) {
    const take = 25,
      skip = (Math.max(1, page) - 1) * take;
    const where = {
      deletedAt: null,
      ...(query
        ? {
            OR: [
              { email: { contains: query, mode: "insensitive" as const } },
              {
                profile: {
                  is: {
                    displayName: {
                      contains: query,
                      mode: "insensitive" as const,
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        select: {
          id: true,
          email: true,
          status: true,
          emailVerifiedAt: true,
          lastLoginAt: true,
          createdAt: true,
          profile: {
            select: { displayName: true, handle: true, avatarKey: true },
          },
          globalRoles: {
            select: { role: { select: { key: true, name: true } } },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, page, pageSize: take, total };
  }
  async setUserStatus(
    actorId: string,
    userId: string,
    status: "ACTIVE" | "SUSPENDED",
    reason?: string,
  ) {
    if (actorId === userId)
      throw new BadRequestException(
        "Administrators cannot change their own account status",
      );
    const [actorAssignments, target] = await Promise.all([
      this.prisma.userRole.findMany({
        where: { userId: actorId, role: { is: { scope: "GLOBAL" } } },
        select: { role: { select: { key: true } } },
      }),
      this.prisma.user.findFirst({
        where: { id: userId, deletedAt: null },
        select: {
          id: true,
          status: true,
          globalRoles: {
            select: { role: { select: { key: true, scope: true } } },
          },
        },
      }),
    ]);
    if (!target) throw new NotFoundException("User not found");
    const actorRoles = new Set(
      actorAssignments.map((assignment) => assignment.role.key),
    );
    const targetGlobalRoles = new Set(
      target.globalRoles
        .filter((assignment) => assignment.role.scope === "GLOBAL")
        .map((assignment) => assignment.role.key),
    );
    if (
      (targetGlobalRoles.has("SUPER_ADMIN") ||
        targetGlobalRoles.has("PLATFORM_ADMIN")) &&
      !actorRoles.has("SUPER_ADMIN")
    ) {
      throw new ForbiddenException(
        "Only a Super Admin can change the status of a platform administrator",
      );
    }
    const user = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: userId },
        data: { status },
        select: { id: true, email: true, status: true },
      });
      if (status === "SUSPENDED")
        await tx.accountSession.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date(), revokeReason: "admin_suspension" },
        });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action:
            status === "SUSPENDED"
              ? "admin.user_suspended"
              : "admin.user_reactivated",
          targetType: "user",
          targetId: userId,
          metadata: { previousStatus: target.status, reason: reason ?? null },
        },
      });
      return updated;
    });
    return user;
  }
  async listPodcasts(page = 1, status?: string) {
    const take = 25,
      skip = (Math.max(1, page) - 1) * take;
    const where = {
      deletedAt: null,
      ...(status && ["DRAFT", "PUBLISHED", "ARCHIVED"].includes(status)
        ? { status: status as "DRAFT" | "PUBLISHED" | "ARCHIVED" }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.podcast.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip,
        take,
        select: {
          id: true,
          title: true,
          slug: true,
          status: true,
          isFeatured: true,
          publishedAt: true,
          createdAt: true,
          creator: {
            select: {
              id: true,
              email: true,
              profile: { select: { displayName: true } },
            },
          },
          _count: { select: { episodes: true } },
        },
      }),
      this.prisma.podcast.count({ where }),
    ]);
    return { items, page, pageSize: take, total };
  }
  async moderatePodcast(
    actorId: string,
    id: string,
    status: "DRAFT" | "PUBLISHED" | "ARCHIVED",
    reason?: string,
  ) {
    const current = await this.prisma.podcast.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!current) throw new NotFoundException("Podcast not found");
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.podcast.update({
        where: { id },
        data: {
          status,
          ...(status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
        },
        select: { id: true, title: true, status: true, publishedAt: true },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "admin.podcast_moderated",
          targetType: "podcast",
          targetId: id,
          metadata: {
            previousStatus: current.status,
            status,
            reason: reason ?? null,
          },
        },
      });
      return item;
    });
  }
  async setFeatured(actorId: string, id: string, featured: boolean) {
    const current = await this.prisma.podcast.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!current) throw new NotFoundException("Podcast not found");
    const item = await this.prisma.podcast.update({
      where: { id },
      data: { isFeatured: featured },
      select: { id: true, title: true, isFeatured: true },
    });
    await this.prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: featured
          ? "admin.podcast_featured"
          : "admin.podcast_unfeatured",
        targetType: "podcast",
        targetId: id,
      },
    });
    return item;
  }
  async listEpisodes(page = 1, status?: string) {
    const take = 25,
      skip = (Math.max(1, page) - 1) * take;
    const where =
      status && ["DRAFT", "PUBLISHED", "PROCESSING", "FAILED"].includes(status)
        ? { status: status as "DRAFT" | "PUBLISHED" | "PROCESSING" | "FAILED" }
        : {};
    const [items, total] = await Promise.all([
      this.prisma.episode.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip,
        take,
        select: {
          id: true,
          title: true,
          status: true,
          publishedAt: true,
          createdAt: true,
          podcast: { select: { id: true, title: true } },
        },
      }),
      this.prisma.episode.count({ where }),
    ]);
    return { items, page, pageSize: take, total };
  }
  async moderateEpisode(
    actorId: string,
    id: string,
    status: "DRAFT" | "PUBLISHED" | "FAILED",
    reason?: string,
  ) {
    const current = await this.prisma.episode.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!current) throw new NotFoundException("Episode not found");
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.episode.update({
        where: { id },
        data: {
          status,
          ...(status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
        },
        select: { id: true, title: true, status: true },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "admin.episode_moderated",
          targetType: "episode",
          targetId: id,
          metadata: {
            previousStatus: current.status,
            status,
            reason: reason ?? null,
          },
        },
      });
      return item;
    });
  }
  async listReports(page = 1, status?: string) {
    const take = 25,
      skip = (Math.max(1, page) - 1) * take;
    const where =
      status &&
      ["PENDING", "REVIEWING", "RESOLVED", "DISMISSED"].includes(status)
        ? {
            status: status as
              | "PENDING"
              | "REVIEWING"
              | "RESOLVED"
              | "DISMISSED",
          }
        : {};
    const db = this.prisma;
    const [items, total] = await Promise.all([
      db.moderationReport.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        include: {
          reporter: {
            select: {
              id: true,
              email: true,
              profile: { select: { displayName: true } },
            },
          },
          moderator: { select: { id: true, email: true } },
        },
      }),
      db.moderationReport.count({ where }),
    ]);
    // متن مکالمه فقط در صف گزارش‌های مدیران و فقط برای مکالمه‌ای که صریحاً گزارش شده بارگذاری می‌شود.
    const enriched = await Promise.all(
      items.map(async (item) => {
        if (item.targetType !== "CONVERSATION") return item;
        const conversation = await db.directConversation.findUnique({
          where: { id: item.targetId },
          select: {
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    profile: { select: { displayName: true } },
                  },
                },
              },
            },
          },
        });
        const messages = await db.directMessage.findMany({
          where: { conversationId: item.targetId },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 20,
          select: { id: true, senderId: true, body: true, createdAt: true },
        });
        return {
          ...item,
          conversationContext: {
            participants:
              conversation?.members.map((member) => ({
                id: member.user.id,
                displayName: member.user.profile?.displayName ?? "Listener",
              })) ?? [],
            messages: messages.reverse().map((message) => ({
              ...message,
              body: message.body.slice(0, 1200),
            })),
          },
        };
      }),
    );
    return { items: enriched, page, pageSize: take, total };
  }
  async updateReport(
    actorId: string,
    id: string,
    status: "REVIEWING" | "RESOLVED" | "DISMISSED",
    resolutionNote?: string,
  ) {
    const report = await this.prisma.moderationReport.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!report) throw new NotFoundException("Report not found");
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.moderationReport.update({
        where: { id },
        data: {
          status,
          moderatorId: actorId,
          resolutionNote: resolutionNote?.trim() || null,
          reviewedAt: status === "REVIEWING" ? null : new Date(),
        },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: actorId,
          action: "admin.report_updated",
          targetType: "moderation_report",
          targetId: id,
          metadata: {
            previousStatus: report.status,
            status,
            resolutionNote: resolutionNote ?? null,
          },
        },
      });
      return item;
    });
  }
  async moderateSocialPost(
    actorId: string,
    postId: string,
    action: "HIDE" | "RESTORE",
    reason?: string,
  ) {
    const db = this.prisma;
    const post = await db.socialPost.findUnique({
      where: { id: postId },
      select: { id: true, moderationHiddenAt: true },
    });
    if (!post) throw new NotFoundException("Social post not found");
    const moderationHiddenAt =
      action === "HIDE" ? (post.moderationHiddenAt ?? new Date()) : null;
    const updated = await db.socialPost.update({
      where: { id: postId },
      data: { moderationHiddenAt },
      select: { id: true, moderationHiddenAt: true },
    });
    await this.prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action:
          action === "HIDE"
            ? "moderation.social_post_hidden"
            : "moderation.social_post_restored",
        targetType: "social_post",
        targetId: postId,
        metadata: { reason: reason?.trim() || null },
      },
    });
    return updated;
  }
  async moderateSocialPostComment(
    actorId: string,
    commentId: string,
    action: "HIDE" | "RESTORE",
    reason?: string,
  ) {
    const db = this.prisma;
    const comment = await db.socialPostComment.findUnique({
      where: { id: commentId },
      select: { id: true, moderationHiddenAt: true },
    });
    if (!comment) throw new NotFoundException("Social post comment not found");
    const moderationHiddenAt =
      action === "HIDE" ? (comment.moderationHiddenAt ?? new Date()) : null;
    const updated = await db.socialPostComment.update({
      where: { id: commentId },
      data: { moderationHiddenAt },
      select: { id: true, moderationHiddenAt: true },
    });
    await this.prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action:
          action === "HIDE"
            ? "moderation.social_comment_hidden"
            : "moderation.social_comment_restored",
        targetType: "social_post_comment",
        targetId: commentId,
        metadata: { reason: reason?.trim() || null },
      },
    });
    return updated;
  }
  async auditLogs(page = 1) {
    const take = 50,
      skip = (Math.max(1, page) - 1) * take;
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where: {
          OR: [
            { action: { startsWith: "admin." } },
            { action: { startsWith: "moderation." } },
            { action: { startsWith: "group." } },
          ],
        },
        orderBy: { createdAt: "desc" },
        skip,
        take,
        select: {
          id: true,
          action: true,
          targetType: true,
          targetId: true,
          metadata: true,
          createdAt: true,
          actor: {
            select: {
              id: true,
              email: true,
              profile: { select: { displayName: true } },
            },
          },
        },
      }),
      this.prisma.auditLog.count({
        where: {
          OR: [
            { action: { startsWith: "admin." } },
            { action: { startsWith: "moderation." } },
            { action: { startsWith: "group." } },
          ],
        },
      }),
    ]);
    return { items, page, pageSize: take, total };
  }
  async settings() {
    return this.prisma.platformSetting.findMany({ orderBy: { key: "asc" } });
  }
  async updateSetting(actorId: string, key: string, value: unknown) {
    if (!/^[a-z][a-z0-9_.-]{1,119}$/.test(key))
      throw new BadRequestException("Invalid setting key");
    const setting = await this.prisma.platformSetting.upsert({
      where: { key },
      create: { key, value: value as never, updatedBy: actorId },
      update: { value: value as never, updatedBy: actorId },
    });
    await this.prisma.auditLog.create({
      data: {
        actorUserId: actorId,
        action: "admin.setting_updated",
        targetType: "platform_setting",
        targetId: key,
      },
    });
    return setting;
  }
}
