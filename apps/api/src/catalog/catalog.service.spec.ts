import { describe, expect, it, vi } from "vitest";
import { BadRequestException } from "@nestjs/common";
import { CatalogService } from "./catalog.service";

describe("CatalogService creator studio", () => {
  it("returns an honest empty overview when an organization has no podcasts", async () => {
    const prisma = { podcast: { findMany: vi.fn().mockResolvedValue([]) } };
    const service = new CatalogService(prisma as never);
    await expect(service.studioOverview("org-empty")).resolves.toMatchObject({
      podcasts: 0,
      episodes: 0,
      listeningSeconds30d: 0,
      playbackEvents30d: 0,
      distinctListeners30d: 0,
      topEpisodes: [],
      metricsBasis: "persisted_listening_history_sessions_30m_window",
    });
  });

  it("does not allow publishing an episode without an audio URL", async () => {
    const tx = {
      episode: {
        findFirst: vi.fn().mockResolvedValue({
          id: "ep1",
          podcastId: "pod1",
          status: "DRAFT",
          audioUrl: null,
        }),
        update: vi.fn(),
      },
      podcast: { update: vi.fn() },
    };
    const prisma = {
      $transaction: vi.fn(
        async (callback: (client: typeof tx) => Promise<unknown>) =>
          callback(tx),
      ),
    };
    const service = new CatalogService(prisma as never);
    await expect(
      service.updateEpisode("org1", "ep1", { status: "PUBLISHED" }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.episode.update).not.toHaveBeenCalled();
  });
});
