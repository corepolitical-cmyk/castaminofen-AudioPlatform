"use client";

import Link from "next/link";
import { useState } from "react";
import { Play } from "lucide-react";
import { PodcastSubscriptionButton } from "@/components/listener-actions";
import { MediaMenu } from "@/components/media-menu";
import { formatCount } from "@/lib/format";
import { usePlayerStore } from "@/lib/player-store";
import type { CatalogPodcast } from "@/lib/catalog";

type Variant = "vertical" | "featured" | "compact" | "skeleton";

export function PodcastCard({
  podcast,
  locale,
  variant = "vertical",
}: {
  podcast?: CatalogPodcast;
  locale: "en" | "fa";
  variant?: Variant;
}) {
  const fa = locale === "fa";
  const [playError, setPlayError] = useState("");
  const [playingRequest, setPlayingRequest] = useState(false);
  if (variant === "skeleton" || !podcast) {
    return (
      <span
        className={`ui-skeleton card-skeleton${variant === "compact" ? " card-skeleton--row" : ""}`}
        role="status"
        aria-label={fa ? "در حال بارگذاری" : "Loading"}
      />
    );
  }

  const href = `/${locale}/podcasts/${podcast.slug}`;
  const playFirstEpisode = async () => {
    if (playingRequest) return;
    setPlayingRequest(true);
    setPlayError("");
    try {
      const api = (
        process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
      ).replace(/\/$/, "");
      const response = await fetch(
        `${api}/catalog/podcasts/${encodeURIComponent(podcast.slug)}`,
        { cache: "no-store" },
      );
      if (!response.ok)
        throw new Error(
          fa
            ? "دریافت قسمت‌های پادکست ناموفق بود."
            : "Unable to load podcast episodes.",
        );
      const payload = (await response.json()) as {
        data?: {
          episodes?: {
            id: string;
            title: string;
            durationSeconds?: number | null;
            imageUrl?: string | null;
          }[];
        };
      };
      const episode = payload.data?.episodes?.[0];
      if (!episode) {
        setPlayError(
          fa
            ? "این پادکست هنوز قسمت قابل پخشی ندارد."
            : "This podcast has no playable episodes yet.",
        );
        return;
      }
      await usePlayerStore.getState().playById(episode.id, {
        title: episode.title,
        podcastTitle: podcast.title,
        podcastSlug: podcast.slug,
        artworkUrl: episode.imageUrl || podcast.coverImageUrl || undefined,
        author: podcast.author || undefined,
        durationSeconds: episode.durationSeconds ?? undefined,
      });
    } catch (error) {
      setPlayError(
        error instanceof Error
          ? error.message
          : fa
            ? "پخش قسمت آغاز نشد."
            : "Unable to start playback.",
      );
    } finally {
      setPlayingRequest(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${href}`);
    } catch {
      /* clipboard may be unavailable */
    }
  };

  return (
    <article
      className={`podcast-card-v${variant === "featured" ? " podcast-card-v--featured" : ""}${variant === "compact" ? " podcast-card-v--compact" : ""}`}
    >
      <Link href={href} className="podcast-card-v__art" aria-hidden={false}>
        {podcast.coverImageUrl ? (
          <img
            src={podcast.coverImageUrl}
            alt=""
            loading="lazy"
            decoding="async"
          />
        ) : (
          <span>C.</span>
        )}
      </Link>
      <div className="podcast-card-v__body">
        <Link href={href}>
          <h3 className="podcast-card-v__title">{podcast.title}</h3>
        </Link>
        <p className="podcast-card-v__meta">
          {podcast.author || (fa ? "سازنده ناشناس" : "Unknown creator")}
        </p>
        <p className="podcast-card-v__meta">
          {formatCount(podcast.totalEpisodes, locale)}{" "}
          {fa ? "قسمت" : "episodes"}
        </p>
        <div className="card-actions">
          <button
            type="button"
            className="card-action card-action--play"
            aria-label={fa ? `پخش ${podcast.title}` : `Play ${podcast.title}`}
            aria-busy={playingRequest}
            disabled={playingRequest}
            onClick={() => void playFirstEpisode()}
          >
            <Play size={16} className="icon-flip" fill="currentColor" />
          </button>
          <PodcastSubscriptionButton
            podcastId={podcast.id}
            locale={locale}
            compact
          />
          <MediaMenu
            locale={locale}
            items={[
              {
                label: fa ? "مشاهده پادکست" : "Open podcast",
                onSelect: () => {
                  window.location.href = href;
                },
              },
              {
                label: fa ? "کپی پیوند" : "Copy link",
                onSelect: () => {
                  void copy();
                },
              },
            ]}
          />
        </div>
        {playError ? (
          <p className="listener-error" role="status">
            {playError}
          </p>
        ) : null}
      </div>
    </article>
  );
}
