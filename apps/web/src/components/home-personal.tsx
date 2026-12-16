"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EpisodeCard } from "@/components/episode-card";
import { PodcastCard } from "@/components/podcast-card";
import { authenticatedRequest } from "@/lib/auth-api";
import { useAuthStore } from "@/lib/auth-store";
import type { CatalogPodcast } from "@/lib/catalog";

type ContinueItem = {
  id: string;
  positionSeconds: number;
  episode: {
    id: string;
    title: string;
    durationSeconds?: number | null;
    imageUrl?: string | null;
    podcast: {
      title: string;
      slug: string;
      coverImageUrl?: string | null;
      author?: string | null;
    };
  };
};

export function HomePersonal({ locale }: { locale: "en" | "fa" }) {
  const fa = locale === "fa";
  const ready = useAuthStore((state) => state.initialized);
  const user = useAuthStore((state) => state.user);
  const [continueItems, setContinueItems] = useState<ContinueItem[]>([]);
  const [recommended, setRecommended] = useState<CatalogPodcast[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!ready || !user) {
      setLoaded(true);
      return;
    }
    let active = true;
    Promise.all([
      authenticatedRequest<{ continueListening: ContinueItem[] }>(
        "/listener/dashboard",
      ).catch(() => ({ continueListening: [] })),
      authenticatedRequest<{ items: CatalogPodcast[] }>(
        "/listener/recommendations",
      ).catch(() => ({ items: [] })),
    ])
      .then(([dashboard, recs]) => {
        if (!active) return;
        setContinueItems(dashboard.continueListening ?? []);
        setRecommended(recs.items ?? []);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [ready, user?.id]);

  if (!ready || !user) return null;

  return (
    <>
      <section className="section-block">
        <div className="section-heading compact">
          <div>
            <div className="eyebrow muted">
              {fa ? "ادامه از همان‌جا" : "PICK UP WHERE YOU LEFT OFF"}
            </div>
            <h2>{fa ? "ادامه شنیدن" : "Continue listening"}</h2>
          </div>
          <Link href={`/${locale}/library`} className="section-count">
            {fa ? "کتابخانه" : "Library"}
          </Link>
        </div>
        {!loaded ? (
          <div className="media-rail media-rail--episodes">
            <EpisodeCard locale={locale} variant="skeleton" />
          </div>
        ) : continueItems.length ? (
          <div className="media-rail media-rail--episodes">
            {continueItems.slice(0, 8).map((item) => (
              <EpisodeCard
                key={item.id}
                locale={locale}
                episode={{
                  id: item.episode.id,
                  title: item.episode.title,
                  durationSeconds: item.episode.durationSeconds,
                  imageUrl: item.episode.imageUrl,
                  podcast: item.episode.podcast,
                }}
                progress={
                  item.episode.durationSeconds
                    ? item.positionSeconds / item.episode.durationSeconds
                    : 0.15
                }
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <p>
              {fa
                ? "با شروع پخش یک قسمت، پیشرفت شما اینجا نمایش داده می‌شود."
                : "Start an episode and your progress will appear here."}
            </p>
          </div>
        )}
      </section>
      <section className="section-block">
        <div className="section-heading compact">
          <div>
            <div className="eyebrow muted">
              {fa ? "بر اساس شنیدن شما" : "BASED ON YOUR LISTENING"}
            </div>
            <h2>{fa ? "پیشنهادی برای شما" : "Recommended"}</h2>
          </div>
        </div>
        {!loaded ? (
          <div className="media-rail">
            <PodcastCard locale={locale} variant="skeleton" />
          </div>
        ) : recommended.length ? (
          <div className="media-rail">
            {recommended.slice(0, 8).map((podcast) => (
              <PodcastCard key={podcast.id} podcast={podcast} locale={locale} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <p>
              {fa
                ? "با دنبال‌کردن و شنیدن، پیشنهادهای مرتبط شکل می‌گیرند."
                : "Follow and listen so recommendations can take shape."}
            </p>
          </div>
        )}
      </section>
    </>
  );
}
