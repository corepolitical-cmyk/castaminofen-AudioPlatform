"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Headphones } from "lucide-react";

type Podcast = {
  id: string;
  title: string;
  slug: string;
  description?: string | null | undefined;
  author?: string | null | undefined;
  coverImageUrl?: string | null | undefined;
  totalEpisodes: number;
};
type Settings = {
  enabled: boolean;
  slideCount: number;
  intervalMs: number;
  selectedPodcastSlug: string;
};
const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/$/, "");
export function DiscoveryHero({
  podcasts,
  locale,
}: {
  podcasts: Podcast[];
  locale: "fa" | "en";
}) {
  const fa = locale === "fa";
  const [settings, setSettings] = useState<Settings>({
    enabled: true,
    slideCount: 5,
    intervalMs: 6000,
    selectedPodcastSlug: "",
  });
  const [customPodcast, setCustomPodcast] = useState<Podcast | null>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    let active = true;
    fetch(`${API}/catalog/ui/navigation`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => {
        if (active && x?.data?.discoveryHero)
          setSettings((s) => ({ ...s, ...x.data.discoveryHero }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!settings.selectedPodcastSlug) {
      setCustomPodcast(null);
      return;
    }
    let active = true;
    fetch(
      `${API}/catalog/podcasts/${encodeURIComponent(settings.selectedPodcastSlug)}`,
      { cache: "no-store" },
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => {
        if (active) {
          const exact = x?.data ?? x;
          setCustomPodcast(
            exact?.slug === settings.selectedPodcastSlug
              ? (exact as Podcast)
              : null,
          );
        }
      })
      .catch(() => {
        if (active) setCustomPodcast(null);
      });
    return () => {
      active = false;
    };
  }, [settings.selectedPodcastSlug]);
  const slides = useMemo(() => {
    const list = podcasts.filter((p) => p.totalEpisodes > 0);
    const chosen =
      (customPodcast?.slug === settings.selectedPodcastSlug
        ? customPodcast
        : undefined) ??
      (settings.selectedPodcastSlug
        ? list.find((p) => p.slug === settings.selectedPodcastSlug)
        : undefined);
    const ordered = chosen
      ? [chosen, ...list.filter((p) => p.id !== chosen.id)]
      : list;
    return ordered.slice(0, Math.max(1, settings.slideCount));
  }, [podcasts, settings, customPodcast]);
  useEffect(() => {
    if (paused || slides.length < 2 || !settings.enabled) return;
    const timer = window.setInterval(
      () => setIndex((i) => (i + 1) % slides.length),
      settings.intervalMs,
    );
    return () => window.clearInterval(timer);
  }, [paused, slides.length, settings.enabled, settings.intervalMs]);
  useEffect(() => {
    setIndex(0);
  }, [slides.length]);
  if (!settings.enabled || !slides.length) return null;
  const item = slides[index % slides.length];
  if (!item) return null;
  return (
    <section
      className="discovery-hero"
      aria-label={fa ? "پادکست‌های محبوب" : "Popular podcasts"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setPaused(false);
      }}
    >
      <div className="discovery-hero__slide" key={item.id}>
        <div className="discovery-hero__copy">
          <span className="listener-eyebrow">
            <Headphones size={14} />{" "}
            {fa ? "پربازدید میان شنوندگان" : "POPULAR WITH LISTENERS"}
          </span>
          <h2>{item.title}</h2>
          <p>
            {item.description?.slice(0, 180) ??
              (fa
                ? "یک انتخاب محبوب برای شنیدن در کستامینوفن."
                : "A listener favourite on Castaminofen.")}
          </p>
          <Link
            className="listener-action"
            href={`/${locale}/podcasts/${item.slug}`}
          >
            {fa ? "مشاهده پادکست" : "Explore podcast"}{" "}
            <ChevronRight size={16} />
          </Link>
        </div>
        <Link
          className="discovery-hero__art"
          href={`/${locale}/podcasts/${item.slug}`}
          aria-label={item.title}
        >
          {item.coverImageUrl ? (
            <img src={item.coverImageUrl} alt="" />
          ) : (
            <span>C.</span>
          )}
        </Link>
      </div>
      {slides.length > 1 ? (
        <div className="discovery-hero__controls">
          <button
            type="button"
            aria-label={fa ? "اسلاید قبلی" : "Previous slide"}
            onClick={() =>
              setIndex((i) => (i - 1 + slides.length) % slides.length)
            }
          >
            <ChevronLeft size={17} />
          </button>
          <div className="discovery-hero__dots">
            {slides.map((p, i) => (
              <button
                key={p.id}
                type="button"
                aria-label={`${fa ? "اسلاید" : "Slide"} ${i + 1}`}
                aria-current={i === index}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
          <button
            type="button"
            aria-label={fa ? "اسلاید بعدی" : "Next slide"}
            onClick={() => setIndex((i) => (i + 1) % slides.length)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      ) : null}
    </section>
  );
}
