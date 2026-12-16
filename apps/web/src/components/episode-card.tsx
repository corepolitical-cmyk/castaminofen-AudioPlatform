"use client";

import Link from "next/link";
import { Play } from "lucide-react";
import { EpisodeFavoriteButton } from "@/components/listener-actions";
import { AddToPlaylistButton } from "@/components/add-to-playlist-button";
import { OfflineDownloadButton } from "@/components/offline-download-button";
import { MediaMenu } from "@/components/media-menu";
import { formatDate, formatDuration } from "@/lib/format";
import type { CatalogEpisode } from "@/lib/catalog";
import { usePlayerStore } from "@/lib/player-store";

type Variant = "row" | "vertical" | "skeleton";

export function EpisodeCard({
  episode,
  locale,
  variant = "row",
  progress,
}: {
  episode?: CatalogEpisode;
  locale: "en" | "fa";
  variant?: Variant;
  progress?: number;
}) {
  const fa = locale === "fa";
  if (variant === "skeleton" || !episode) {
    return (
      <span
        className="ui-skeleton card-skeleton card-skeleton--row"
        role="status"
        aria-label={fa ? "در حال بارگذاری" : "Loading"}
      />
    );
  }

  const href = `/${locale}/episodes/${episode.id}`;
  const art = episode.imageUrl || episode.podcast.coverImageUrl;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${href}`);
    } catch {
      /* clipboard may be unavailable */
    }
  };

  return (
    <article
      className={`episode-card${variant === "row" ? " episode-card--row" : ""}`}
    >
      <Link href={href} className="episode-card__art">
        {art ? (
          <img src={art} alt="" loading="lazy" decoding="async" />
        ) : (
          <span>♫</span>
        )}
      </Link>
      <div className="episode-card__body">
        <Link href={href}>
          <h3 className="episode-card__title">{episode.title}</h3>
        </Link>
        <p className="episode-card__meta">{episode.podcast.title}</p>
        <p className="episode-card__meta">
          {[
            episode.podcast.author,
            formatDuration(episode.durationSeconds, locale),
            formatDate(episode.publishedAt, locale),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {progress != null && progress > 0 ? (
          <span className="episode-progress" aria-hidden="true">
            <i
              style={{
                width: `${Math.min(100, Math.max(2, progress * 100))}%`,
              }}
            />
          </span>
        ) : null}
      </div>
      <div className="card-actions">
        <button
          type="button"
          className="card-action card-action--play"
          aria-label={fa ? `پخش ${episode.title}` : `Play ${episode.title}`}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void usePlayerStore.getState().playById(episode.id, {
              title: episode.title,
              podcastTitle: episode.podcast.title,
              podcastSlug: episode.podcast.slug,
              artworkUrl: art,
              author: episode.podcast.author,
              durationSeconds: episode.durationSeconds,
            });
          }}
        >
          <Play size={16} className="icon-flip" fill="currentColor" />
        </button>
        <EpisodeFavoriteButton episodeId={episode.id} locale={locale} compact />
        <AddToPlaylistButton episodeId={episode.id} locale={locale} />
        <OfflineDownloadButton
          episode={{
            id: episode.id,
            title: episode.title,
            podcastTitle: episode.podcast.title,
            podcastSlug: episode.podcast.slug,
            ...(art !== undefined ? { artworkUrl: art } : {}),
            ...(episode.podcast.author !== undefined
              ? { author: episode.podcast.author }
              : {}),
            ...(episode.durationSeconds !== undefined
              ? { durationSeconds: episode.durationSeconds }
              : {}),
          }}
          locale={locale}
        />
        <MediaMenu
          locale={locale}
          items={[
            {
              label: fa ? "پخش بعدی" : "Play next",
              onSelect: () => {
                void usePlayerStore.getState().enqueueById(
                  episode.id,
                  {
                    title: episode.title,
                    podcastTitle: episode.podcast.title,
                    podcastSlug: episode.podcast.slug,
                    artworkUrl: art,
                    author: episode.podcast.author,
                    durationSeconds: episode.durationSeconds,
                  },
                  true,
                );
              },
            },
            {
              label: fa ? "افزودن به صف پخش" : "Add to queue",
              onSelect: () => {
                void usePlayerStore.getState().enqueueById(episode.id, {
                  title: episode.title,
                  podcastTitle: episode.podcast.title,
                  podcastSlug: episode.podcast.slug,
                  artworkUrl: art,
                  author: episode.podcast.author,
                  durationSeconds: episode.durationSeconds,
                });
              },
            },
            {
              label: fa ? "رفتن به قسمت" : "Open episode",
              onSelect: () => {
                window.location.href = href;
              },
            },
            {
              label: fa ? "مشاهده پادکست" : "Open podcast",
              onSelect: () => {
                window.location.href = `/${locale}/podcasts/${episode.podcast.slug}`;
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
    </article>
  );
}
