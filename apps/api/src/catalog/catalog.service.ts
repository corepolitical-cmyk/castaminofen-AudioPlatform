import {
  Inject,
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import type { Prisma } from "../generated/prisma/client";
import type {
  CreateEpisodeDto,
  CreatePodcastDto,
  UpdatePodcastDto,
} from "./catalog.dto";

const publicPodcastWhere = {
  status: "PUBLISHED" as const,
  visibility: "PUBLIC" as const,
  deletedAt: null,
};

@Injectable()
export class CatalogService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async uiNavigation() {
    const navigationDefaults = {
      guestMobile: ["home", "explore", "search", "library"],
      memberMobile: ["home", "search", "community", "studio", "profile"],
      memberDesktop: [
        "home",
        "explore",
        "community",
        "groups",
        "messages",
        "library",
        "dashboard",
        "studio",
        "profile",
      ],
    };
    const componentDefaults = {
      globalPlayer: true,
      notifications: true,
      footer: true,
      globalSearch: true,
    };
    const [navigationSetting, componentSetting, discoverySetting] =
      await Promise.all([
        this.prisma.platformSetting.findUnique({
          where: { key: "ui.navigation" },
          select: { value: true },
        }),
        this.prisma.platformSetting.findUnique({
          where: { key: "ui.components" },
          select: { value: true },
        }),
        this.prisma.platformSetting.findUnique({
          where: { key: "ui.discoveryHero" },
          select: { value: true },
        }),
      ]);
    const readObject = (value: unknown) =>
      value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {};
    const navigation = readObject(navigationSetting?.value);
    const components = readObject(componentSetting?.value);
    const discovery = readObject(discoverySetting?.value);
    const discoveryHero = {
      enabled:
        typeof discovery.enabled === "boolean" ? discovery.enabled : true,
      slideCount:
        typeof discovery.slideCount === "number"
          ? Math.max(1, Math.min(12, Math.floor(discovery.slideCount)))
          : 5,
      intervalMs:
        typeof discovery.intervalMs === "number"
          ? Math.max(3000, Math.min(20000, Math.floor(discovery.intervalMs)))
          : 6000,
      selectedPodcastSlug:
        typeof discovery.selectedPodcastSlug === "string"
          ? discovery.selectedPodcastSlug.slice(0, 120)
          : "",
    };
    const allowed = new Set([
      "home",
      "explore",
      "library",
      "profile",
      "community",
      "groups",
      "messages",
      "dashboard",
      "studio",
      "search",
    ]);
    const clean = (input: unknown, fallback: string[]) =>
      Array.isArray(input)
        ? [
            ...new Set(
              input.filter(
                (item): item is string =>
                  typeof item === "string" && allowed.has(item),
              ),
            ),
          ].slice(0, 9)
        : fallback;
    return {
      navigation: {
        guestMobile: clean(
          navigation.guestMobile,
          navigationDefaults.guestMobile,
        ),
        memberMobile: clean(
          navigation.memberMobile,
          navigationDefaults.memberMobile,
        ),
        memberDesktop: clean(
          navigation.memberDesktop,
          navigationDefaults.memberDesktop,
        ),
      },
      discoveryHero,
      components: {
        globalPlayer:
          typeof components.globalPlayer === "boolean"
            ? components.globalPlayer
            : componentDefaults.globalPlayer,
        notifications:
          typeof components.notifications === "boolean"
            ? components.notifications
            : componentDefaults.notifications,
        footer:
          typeof components.footer === "boolean"
            ? components.footer
            : componentDefaults.footer,
        globalSearch:
          typeof components.globalSearch === "boolean"
            ? components.globalSearch
            : componentDefaults.globalSearch,
      },
    };
  }

  async searchAll(query: string) {
    // Normalize common Persian/Arabic keyboard variants and match every meaningful
    // token independently. This is intentionally tolerant of partial phrases.
    const normalized = query
      .trim()
      .slice(0, 80)
      .replace(/[يى]/g, "ی")
      .replace(/ك/g, "ک")
      .replace(/\u0640/g, "")
      .replace(/[\u064B-\u065F]/g, "")
      .replace(/\s+/g, " ");
    const terms = [
      ...new Set(
        normalized
          .split(" ")
          .map((term) => term.trim())
          .filter((term) => term.length >= 2),
      ),
    ].slice(0, 6);
    if (!terms.length)
      return { podcasts: [], episodes: [], users: [], groups: [] };

    const [podcasts, episodes, users, groups] = await Promise.all([
      this.prisma.podcast.findMany({
        where: {
          ...publicPodcastWhere,
          AND: terms.map((term) => ({
            OR: [
              { title: { contains: term, mode: "insensitive" as const } },
              { description: { contains: term, mode: "insensitive" as const } },
              { author: { contains: term, mode: "insensitive" as const } },
            ],
          })),
        },
        take: 12,
        orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }],
        select: {
          id: true,
          title: true,
          slug: true,
          author: true,
          coverImageUrl: true,
          totalEpisodes: true,
        },
      }),
      this.prisma.episode.findMany({
        where: {
          status: "PUBLISHED",
          podcast: { is: { ...publicPodcastWhere, deletedAt: null } },
          AND: terms.map((term) => ({
            OR: [
              { title: { contains: term, mode: "insensitive" as const } },
              { description: { contains: term, mode: "insensitive" as const } },
              {
                podcast: {
                  is: {
                    title: { contains: term, mode: "insensitive" as const },
                  },
                },
              },
            ],
          })),
        },
        take: 12,
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          title: true,
          podcast: { select: { title: true, slug: true } },
        },
      }),
      this.prisma.userProfile.findMany({
        where: {
          visibility: "PUBLIC",
          handle: { not: null },
          user: { is: { status: "ACTIVE", deletedAt: null } },
          AND: terms.map((term) => ({
            OR: [
              { displayName: { contains: term, mode: "insensitive" as const } },
              {
                handle: {
                  contains: term.toLowerCase(),
                  mode: "insensitive" as const,
                },
              },
            ],
          })),
        },
        take: 12,
        orderBy: { displayName: "asc" },
        select: {
          userId: true,
          displayName: true,
          handle: true,
          avatarKey: true,
        },
      }),
      this.prisma.communityGroup.findMany({
        where: {
          visibility: "PUBLIC",
          archivedAt: null,
          AND: terms.map((term) => ({
            OR: [
              { name: { contains: term, mode: "insensitive" as const } },
              { description: { contains: term, mode: "insensitive" as const } },
            ],
          })),
        },
        take: 12,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          slug: true,
          _count: { select: { members: { where: { status: "ACTIVE" } } } },
        },
      }),
    ]);
    return {
      podcasts,
      episodes,
      users: users.map((u) => ({
        id: u.userId,
        displayName: u.displayName,
        handle: u.handle,
        avatarKey: u.avatarKey,
      })),
      groups,
    };
  }

  async listPodcasts(input: {
    q?: string;
    language?: string;
    category?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Math.min(100000, input.page ?? 1));
    const limit = Math.max(1, Math.min(50, input.limit ?? 20));
    const where = {
      ...publicPodcastWhere,
      ...(input.language ? { language: input.language } : {}),
      ...(input.q?.trim()
        ? {
            OR: [
              {
                title: {
                  contains: input.q.trim().slice(0, 100),
                  mode: "insensitive" as const,
                },
              },
              {
                description: {
                  contains: input.q.trim().slice(0, 100),
                  mode: "insensitive" as const,
                },
              },
              {
                author: {
                  contains: input.q.trim().slice(0, 100),
                  mode: "insensitive" as const,
                },
              },
              {
                categories: {
                  some: {
                    category: {
                      isActive: true,
                      name: {
                        contains: input.q.trim().slice(0, 100),
                        mode: "insensitive" as const,
                      },
                    },
                  },
                },
              },
              {
                tags: {
                  some: {
                    tag: {
                      name: {
                        contains: input.q.trim().slice(0, 100),
                        mode: "insensitive" as const,
                      },
                    },
                  },
                },
              },
            ],
          }
        : {}),
      ...(input.category
        ? {
            categories: {
              some: { category: { slug: input.category, isActive: true } },
            },
          }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.podcast.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }],
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          language: true,
          author: true,
          coverImageUrl: true,
          isExplicit: true,
          isFeatured: true,
          totalEpisodes: true,
          publishedAt: true,
          categories: {
            select: { category: { select: { name: true, slug: true } } },
          },
        },
      }),
      this.prisma.podcast.count({ where }),
    ]);
    return {
      items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async getPodcast(slug: string) {
    const podcast = await this.prisma.podcast.findFirst({
      where: { ...publicPodcastWhere, slug },
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        language: true,
        author: true,
        websiteUrl: true,
        coverImageUrl: true,
        isExplicit: true,
        isFeatured: true,
        totalEpisodes: true,
        publishedAt: true,
        categories: {
          select: { category: { select: { name: true, slug: true } } },
        },
        creator: {
          select: {
            status: true,
            profile: {
              select: { displayName: true, handle: true, visibility: true },
            },
          },
        },
        episodes: {
          where: { status: "PUBLISHED" },
          orderBy: [
            { publishedAt: { sort: "desc", nulls: "last" } },
            { createdAt: "desc" },
          ],
          take: 100,
          select: {
            id: true,
            title: true,
            slug: true,
            description: true,
            audioUrl: true,
            audioMimeType: true,
            durationSeconds: true,
            imageUrl: true,
            episodeNumber: true,
            seasonNumber: true,
            isExplicit: true,
            publishedAt: true,
          },
        },
      },
    });
    if (!podcast) throw new NotFoundException("Podcast not found");
    const creatorProfile = podcast.creator?.profile;
    return {
      ...podcast,
      creator:
        podcast.creator?.status === "ACTIVE" &&
        creatorProfile?.visibility === "PUBLIC"
          ? {
              profile: {
                displayName: creatorProfile.displayName,
                handle: creatorProfile.handle,
              },
            }
          : null,
    };
  }

  async getCreator(handle: string) {
    const creator = await this.prisma.user.findFirst({
      where: {
        profile: { is: { handle, visibility: "PUBLIC" } },
        status: "ACTIVE",
        deletedAt: null,
      },
      select: {
        id: true,
        profile: { select: { displayName: true, handle: true, bio: true } },
        podcastsCreated: {
          where: publicPodcastWhere,
          orderBy: { publishedAt: "desc" },
          select: {
            id: true,
            title: true,
            slug: true,
            description: true,
            coverImageUrl: true,
            totalEpisodes: true,
            publishedAt: true,
          },
        },
      },
    });
    if (!creator) throw new NotFoundException("Creator not found");
    return creator;
  }

  async searchEpisodes(query: string) {
    const q = query.trim().slice(0, 100);
    if (q.length < 2) return { items: [] };
    const items = await this.prisma.episode.findMany({
      where: {
        status: "PUBLISHED",
        podcast: { is: publicPodcastWhere },
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
          { podcast: { is: { title: { contains: q, mode: "insensitive" } } } },
          { podcast: { is: { author: { contains: q, mode: "insensitive" } } } },
        ],
      },
      take: 10,
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        audioUrl: true,
        durationSeconds: true,
        imageUrl: true,
        publishedAt: true,
        podcast: {
          select: {
            title: true,
            slug: true,
            author: true,
            coverImageUrl: true,
          },
        },
      },
    });
    return { items };
  }

  async getEpisodeWaveform(id: string) {
    const rows = await this.prisma.$queryRaw<
      Array<{
        waveformPeaks: unknown;
        waveformAudioUrl: string | null;
        audioUrl: string | null;
        durationSeconds: number | null;
      }>
    >`
      SELECT e."waveformPeaks", e."waveformAudioUrl", e."audioUrl", e."durationSeconds"
      FROM "episodes" e JOIN "podcasts" p ON p."id" = e."podcastId"
      WHERE e."id" = ${id} AND e."status" = 'PUBLISHED' AND p."status" = 'PUBLISHED'
        AND p."visibility" = 'PUBLIC' AND p."deletedAt" IS NULL LIMIT 1`;
    const row = rows[0];
    if (!row) throw new NotFoundException("Episode not found");
    if (!row.audioUrl)
      return {
        status: "unavailable" as const,
        peaks: [],
        durationSeconds: row.durationSeconds,
      };
    if (
      !Array.isArray(row.waveformPeaks) ||
      row.waveformAudioUrl !== row.audioUrl
    ) {
      return {
        status: "pending" as const,
        peaks: [],
        durationSeconds: row.durationSeconds,
      };
    }
    const peaks = row.waveformPeaks.filter(
      (value): value is number =>
        typeof value === "number" && Number.isFinite(value),
    );
    return {
      status: peaks.length ? ("ready" as const) : ("pending" as const),
      peaks,
      durationSeconds: row.durationSeconds,
    };
  }

  async getEpisode(id: string) {
    const episode = await this.prisma.episode.findFirst({
      where: { id, status: "PUBLISHED", podcast: { is: publicPodcastWhere } },
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        audioUrl: true,
        audioMimeType: true,
        durationSeconds: true,
        imageUrl: true,
        episodeNumber: true,
        seasonNumber: true,
        isExplicit: true,
        publishedAt: true,
        podcast: {
          select: {
            title: true,
            slug: true,
            coverImageUrl: true,
            author: true,
          },
        },
      },
    });
    if (!episode) throw new NotFoundException("Episode not found");
    return episode;
  }

  async latestEpisodes(page = 1, limit = 20) {
    const safePage = Math.max(1, Math.min(100000, page));
    const safeLimit = Math.max(1, Math.min(50, limit));
    const where = {
      status: "PUBLISHED" as const,
      podcast: { is: publicPodcastWhere },
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.episode.findMany({
        where,
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
        orderBy: [
          { publishedAt: { sort: "desc", nulls: "last" } },
          { createdAt: "desc" },
        ],
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          durationSeconds: true,
          imageUrl: true,
          publishedAt: true,
          podcast: {
            select: {
              title: true,
              slug: true,
              coverImageUrl: true,
              author: true,
            },
          },
        },
      }),
      this.prisma.episode.count({ where }),
    ]);
    return {
      items,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        pages: Math.ceil(total / safeLimit),
      },
    };
  }

  async popularPodcasts(limit = 8) {
    const safeLimit = Math.max(1, Math.min(20, Math.trunc(limit) || 8));
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const history = await this.prisma.listeningHistory.groupBy({
      by: ["episodeId"],
      where: {
        startedAt: { gte: since },
        episode: {
          is: { status: "PUBLISHED", podcast: { is: publicPodcastWhere } },
        },
      },
      _sum: { listenedSeconds: true },
      _count: { _all: true },
      orderBy: { _sum: { listenedSeconds: "desc" } },
      take: 500,
    });
    if (!history.length) return this.featuredPodcasts(safeLimit);
    const episodes = await this.prisma.episode.findMany({
      where: { id: { in: history.map((row) => row.episodeId) } },
      select: { id: true, podcastId: true },
    });
    const episodePodcast = new Map<string, string>(
      episodes.map((episode): [string, string] => [
        episode.id,
        episode.podcastId,
      ]),
    );
    const podcastByEpisode = new Map<
      string,
      { podcastId: string | undefined; seconds: number }
    >(
      history.map(
        (row): [string, { podcastId: string | undefined; seconds: number }] => [
          row.episodeId,
          {
            podcastId: episodePodcast.get(row.episodeId),
            seconds: row._sum.listenedSeconds ?? 0,
          },
        ],
      ),
    );
    const totals = new Map<string, number>();
    for (const row of history) {
      const item = podcastByEpisode.get(row.episodeId);
      if (item?.podcastId)
        totals.set(
          item.podcastId,
          (totals.get(item.podcastId) ?? 0) + item.seconds,
        );
    }
    const rankedIds = [...totals.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, safeLimit)
      .map(([id]) => id);
    if (!rankedIds.length) return this.featuredPodcasts(safeLimit);
    const rows = await this.prisma.podcast.findMany({
      where: { ...publicPodcastWhere, id: { in: rankedIds } },
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        language: true,
        author: true,
        coverImageUrl: true,
        totalEpisodes: true,
        categories: {
          select: { category: { select: { name: true, slug: true } } },
        },
      },
    });
    const byId = new Map<string, (typeof rows)[number]>(
      rows.map((row): [string, (typeof rows)[number]] => [row.id, row]),
    );
    const ranked = rankedIds.flatMap((id) => {
      const row = byId.get(id);
      return row ? [row] : [];
    });
    if (ranked.length >= safeLimit) return ranked;
    const featured = await this.featuredPodcasts(safeLimit);
    const seen = new Set(ranked.map((row) => row.id));
    return [...ranked, ...featured.filter((row) => !seen.has(row.id))].slice(
      0,
      safeLimit,
    );
  }

  async featuredPodcasts(limit = 8) {
    return this.prisma.podcast.findMany({
      where: { ...publicPodcastWhere, isFeatured: true },
      orderBy: { publishedAt: "desc" },
      take: Math.max(1, Math.min(20, limit)),
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        language: true,
        author: true,
        coverImageUrl: true,
        totalEpisodes: true,
        categories: {
          select: { category: { select: { name: true, slug: true } } },
        },
      },
    });
  }

  async trendingEpisodes(limit = 10) {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const ranked = await this.prisma.listeningHistory.groupBy({
      by: ["episodeId"],
      where: {
        startedAt: { gte: since },
        episode: {
          is: { status: "PUBLISHED", podcast: { is: publicPodcastWhere } },
        },
      },
      _sum: { listenedSeconds: true },
      _count: { _all: true },
      orderBy: { _sum: { listenedSeconds: "desc" } },
      take: Math.max(1, Math.min(20, limit)),
    });
    if (!ranked.length)
      return { items: [], basis: "insufficient_listening_data" };
    const episodes = await this.prisma.episode.findMany({
      where: { id: { in: ranked.map((x) => x.episodeId) } },
      select: {
        id: true,
        title: true,
        slug: true,
        durationSeconds: true,
        imageUrl: true,
        publishedAt: true,
        podcast: { select: { title: true, slug: true, coverImageUrl: true } },
      },
    });
    const byId = new Map(episodes.map((x) => [x.id, x]));
    return {
      items: ranked.flatMap((x) => {
        const episode = byId.get(x.episodeId);
        return episode
          ? [
              {
                ...episode,
                listenedSeconds: x._sum.listenedSeconds ?? 0,
                sessions: x._count._all,
              },
            ]
          : [];
      }),
      basis: "last_30_days_listening_history",
    };
  }

  async listOrganizationPodcasts(organizationId: string) {
    return this.prisma.podcast.findMany({
      where: { organizationId, deletedAt: null },
      orderBy: [{ updatedAt: "desc" }],
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        language: true,
        author: true,
        coverImageUrl: true,
        status: true,
        visibility: true,
        totalEpisodes: true,
        publishedAt: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { episodes: true } },
      },
    });
  }

  async listOrganizationEpisodes(organizationId: string, podcastId?: string) {
    return this.prisma.episode.findMany({
      where: {
        podcast: { is: { organizationId, deletedAt: null } },
        ...(podcastId ? { podcastId } : {}),
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 200,
      select: {
        id: true,
        podcastId: true,
        title: true,
        slug: true,
        description: true,
        audioUrl: true,
        audioMimeType: true,
        durationSeconds: true,
        imageUrl: true,
        status: true,
        publishedAt: true,
        createdAt: true,
        updatedAt: true,
        podcast: { select: { title: true, slug: true } },
      },
    });
  }

  async studioOverview(organizationId: string) {
    const podcasts = await this.prisma.podcast.findMany({
      where: { organizationId, deletedAt: null },
      select: { id: true, status: true },
    });
    const podcastIds = podcasts.map((podcast) => podcast.id);
    if (!podcastIds.length)
      return {
        podcasts: 0,
        publishedPodcasts: 0,
        episodes: 0,
        publishedEpisodes: 0,
        draftEpisodes: 0,
        listeningSeconds30d: 0,
        playbackEvents30d: 0,
        distinctListeners30d: 0,
        topEpisodes: [],
        metricsBasis: "persisted_listening_history_sessions_30m_window",
      };
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [episodes, recentEvents, listeners, top] = await Promise.all([
      this.prisma.episode.groupBy({
        by: ["status"],
        where: { podcastId: { in: podcastIds } },
        _count: { _all: true },
      }),
      this.prisma.listeningHistory.aggregate({
        where: {
          startedAt: { gte: since },
          episode: { is: { podcastId: { in: podcastIds } } },
        },
        _sum: { listenedSeconds: true },
        _count: { _all: true },
      }),
      this.prisma.listeningHistory.groupBy({
        by: ["userId"],
        where: {
          startedAt: { gte: since },
          episode: { is: { podcastId: { in: podcastIds } } },
        },
      }),
      this.prisma.listeningHistory.groupBy({
        by: ["episodeId"],
        where: {
          startedAt: { gte: since },
          episode: { is: { podcastId: { in: podcastIds } } },
        },
        _sum: { listenedSeconds: true },
        orderBy: { _sum: { listenedSeconds: "desc" } },
        take: 5,
      }),
    ]);
    const episodeCounts = new Map(
      episodes.map((row) => [row.status, row._count._all]),
    );
    const topIds = top.map((row) => row.episodeId);
    const topDetails = topIds.length
      ? await this.prisma.episode.findMany({
          where: { id: { in: topIds } },
          select: {
            id: true,
            title: true,
            podcast: { select: { title: true } },
          },
        })
      : [];
    const detailById = new Map(
      topDetails.map((episode) => [episode.id, episode]),
    );
    return {
      podcasts: podcasts.length,
      publishedPodcasts: podcasts.filter(
        (podcast) => podcast.status === "PUBLISHED",
      ).length,
      episodes: [...episodeCounts.values()].reduce(
        (sum, count) => sum + count,
        0,
      ),
      publishedEpisodes: episodeCounts.get("PUBLISHED") ?? 0,
      draftEpisodes: episodeCounts.get("DRAFT") ?? 0,
      listeningSeconds30d: recentEvents._sum.listenedSeconds ?? 0,
      playbackEvents30d: recentEvents._count._all,
      distinctListeners30d: listeners.length,
      topEpisodes: top.flatMap((row) => {
        const detail = detailById.get(row.episodeId);
        return detail
          ? [
              {
                id: detail.id,
                title: detail.title,
                podcastTitle: detail.podcast.title,
                listenedSeconds: row._sum.listenedSeconds ?? 0,
              },
            ]
          : [];
      }),
      metricsBasis: "persisted_listening_history_sessions_30m_window",
    };
  }

  private async notifyCreatorFollowers(
    tx: Prisma.TransactionClient,
    podcastId: string,
    episodeId: string,
  ) {
    const podcast = await tx.podcast.findUnique({
      where: { id: podcastId },
      select: {
        createdByUserId: true,
        creator: { select: { profile: { select: { showActivity: true } } } },
      },
    });
    if (
      !podcast?.createdByUserId ||
      podcast.creator?.profile?.showActivity === false
    )
      return;
    const followers = await tx.userFollow.findMany({
      where: { followingId: podcast.createdByUserId },
      select: { followerId: true },
    });
    if (!followers.length) return;
    await tx.notificationOutbox.createMany({
      data: followers.map((row: { followerId: string }) => ({
        eventType: "FOLLOWED_CREATOR_NEW_EPISODE",
        dedupeKey: `episode-published:${episodeId}:${row.followerId}`,
        payload: {
          recipientId: row.followerId,
          actorId: podcast.createdByUserId,
          type: "FOLLOWED_CREATOR_NEW_EPISODE",
          entityType: "episode",
          entityId: episodeId,
        },
      })),
      skipDuplicates: true,
    });
  }

  async updateEpisode(
    organizationId: string,
    episodeId: string,
    input: Partial<CreateEpisodeDto>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.episode.findFirst({
        where: {
          id: episodeId,
          podcast: { is: { organizationId, deletedAt: null } },
        },
        select: { id: true, podcastId: true, status: true, audioUrl: true },
      });
      if (!current) throw new NotFoundException("Episode not found");
      const nextAudioUrl =
        input.audioUrl !== undefined ? input.audioUrl : current.audioUrl;
      const nextStatus = input.status ?? current.status;
      if (nextStatus === "PUBLISHED" && !nextAudioUrl)
        throw new BadRequestException(
          "An audio URL is required before publishing an episode",
        );
      const updated = await tx.episode.update({
        where: { id: episodeId },
        data: {
          ...(input.title !== undefined ? { title: input.title.trim() } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.audioUrl !== undefined ? { audioUrl: input.audioUrl } : {}),
          ...(input.audioMimeType !== undefined
            ? { audioMimeType: input.audioMimeType }
            : {}),
          ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
          ...(input.isExplicit !== undefined
            ? { isExplicit: input.isExplicit }
            : {}),
          ...(input.status !== undefined
            ? {
                status: input.status,
                publishedAt: input.status === "PUBLISHED" ? new Date() : null,
              }
            : {}),
        },
        select: {
          id: true,
          title: true,
          slug: true,
          status: true,
          publishedAt: true,
          updatedAt: true,
        },
      });
      if (current.status !== "PUBLISHED" && nextStatus === "PUBLISHED") {
        await tx.podcast.update({
          where: { id: current.podcastId },
          data: { totalEpisodes: { increment: 1 } },
        });
        await this.notifyCreatorFollowers(tx, current.podcastId, episodeId);
      }
      if (current.status === "PUBLISHED" && nextStatus !== "PUBLISHED")
        await tx.podcast.update({
          where: { id: current.podcastId },
          data: { totalEpisodes: { decrement: 1 } },
        });
      return updated;
    });
  }

  async deleteEpisode(organizationId: string, episodeId: string) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.episode.findFirst({
        where: {
          id: episodeId,
          podcast: { is: { organizationId, deletedAt: null } },
        },
        select: { id: true, podcastId: true, status: true },
      });
      if (!current) throw new NotFoundException("Episode not found");
      await tx.episode.delete({ where: { id: episodeId } });
      if (current.status === "PUBLISHED")
        await tx.podcast.update({
          where: { id: current.podcastId },
          data: { totalEpisodes: { decrement: 1 } },
        });
      return { deleted: true };
    });
  }

  async createEpisode(
    organizationId: string,
    podcastId: string,
    input: CreateEpisodeDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const podcast = await tx.podcast.findFirst({
        where: { id: podcastId, organizationId, deletedAt: null },
        select: { id: true },
      });
      if (!podcast) throw new NotFoundException("Podcast not found");
      const duplicate = await tx.episode.findUnique({
        where: { podcastId_slug: { podcastId, slug: input.slug } },
        select: { id: true },
      });
      if (duplicate)
        throw new ConflictException(
          "Episode slug already exists in this podcast",
        );
      const status = input.status ?? "DRAFT";
      if (status === "PUBLISHED" && !input.audioUrl)
        throw new BadRequestException(
          "An audio URL is required before publishing an episode",
        );
      const created = await tx.episode.create({
        data: {
          podcastId,
          guid: `urn:castaminofen:creator:${podcastId}:${input.slug}`,
          title: input.title.trim(),
          slug: input.slug,
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.audioUrl !== undefined ? { audioUrl: input.audioUrl } : {}),
          ...(input.audioMimeType !== undefined
            ? { audioMimeType: input.audioMimeType }
            : {}),
          ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
          isExplicit: input.isExplicit ?? false,
          status,
          ...(status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
        },
        select: {
          id: true,
          title: true,
          slug: true,
          status: true,
          createdAt: true,
        },
      });
      if (created.status === "PUBLISHED") {
        await tx.podcast.update({
          where: { id: podcastId },
          data: { totalEpisodes: { increment: 1 } },
        });
        await this.notifyCreatorFollowers(tx, podcastId, created.id);
      }
      return created;
    });
  }

  async listCategories() {
    return this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        parentId: true,
        _count: { select: { podcasts: true } },
      },
    });
  }

  async createForOrganization(
    organizationId: string,
    userId: string,
    input: CreatePodcastDto,
  ) {
    const existing = await this.prisma.podcast.findUnique({
      where: { slug: input.slug },
      select: { id: true },
    });
    if (existing) throw new ConflictException("Podcast slug already exists");
    return this.prisma.podcast.create({
      data: {
        organizationId,
        createdByUserId: userId,
        title: input.title.trim(),
        slug: input.slug,
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        language: input.language ?? "fa",
        ...(input.author !== undefined ? { author: input.author } : {}),
        ...(input.websiteUrl !== undefined
          ? { websiteUrl: input.websiteUrl }
          : {}),
        ...(input.coverImageUrl !== undefined
          ? { coverImageUrl: input.coverImageUrl }
          : {}),
        isExplicit: input.isExplicit ?? false,
      },
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        createdAt: true,
      },
    });
  }

  async updateForOrganization(
    organizationId: string,
    podcastId: string,
    input: UpdatePodcastDto,
  ) {
    const existing = await this.prisma.podcast.findFirst({
      where: { id: podcastId, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException("Podcast not found");
    return this.prisma.podcast.update({
      where: { id: podcastId },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.language !== undefined ? { language: input.language } : {}),
        ...(input.author !== undefined ? { author: input.author } : {}),
        ...(input.websiteUrl !== undefined
          ? { websiteUrl: input.websiteUrl }
          : {}),
        ...(input.coverImageUrl !== undefined
          ? { coverImageUrl: input.coverImageUrl }
          : {}),
        ...(input.isExplicit !== undefined
          ? { isExplicit: input.isExplicit }
          : {}),
        ...(input.status !== undefined
          ? {
              status: input.status,
              publishedAt: input.status === "PUBLISHED" ? new Date() : null,
            }
          : {}),
      },
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        updatedAt: true,
      },
    });
  }
}
