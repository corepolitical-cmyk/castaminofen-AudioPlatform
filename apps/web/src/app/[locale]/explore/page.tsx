import type { Metadata } from "next";
import Link from "next/link";
import {
  catalogGet,
  type CatalogCategory,
  type CatalogEpisode,
  type CatalogPlaylist,
  type CatalogPodcast,
} from "@/lib/catalog";
import { PodcastCard } from "@/components/podcast-card";
import { EpisodeCard } from "@/components/episode-card";
import { SocialDiscovery } from "@/components/social-discovery";
import { DiscoveryHero } from "@/components/discovery-hero";

export const metadata: Metadata = {
  title: "Explore podcasts | Castaminofen",
  description: "Discover podcasts and the latest episodes on Castaminofen.",
};

export default async function ExplorePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const { locale } = await params;
  const { q, category } = await searchParams;
  const fa = locale === "fa";
  const loc = locale === "fa" ? "fa" : "en";
  const [
    podcasts,
    episodes,
    featured,
    categories,
    trending,
    publicPlaylists,
    popular,
  ] = await Promise.all([
    catalogGet<{ items: CatalogPodcast[] }>(
      `/catalog/podcasts?limit=24${q ? `&q=${encodeURIComponent(q)}` : ""}${category ? `&category=${encodeURIComponent(category)}` : ""}`,
      { items: [] },
    ),
    catalogGet<{ items: CatalogEpisode[] }>(
      "/catalog/episodes/latest?limit=12",
      { items: [] },
    ),
    catalogGet<CatalogPodcast[]>("/catalog/podcasts/featured?limit=8", []),
    catalogGet<CatalogCategory[]>("/catalog/categories", []),
    catalogGet<{ items: CatalogEpisode[] }>(
      "/catalog/episodes/trending?limit=8",
      { items: [] },
    ),
    catalogGet<CatalogPlaylist[]>("/catalog/playlists", []),
    catalogGet<CatalogPodcast[]>("/catalog/podcasts/popular?limit=8", []),
  ]);
  const list = podcasts.items ?? [];
  const latest = episodes.items ?? [];
  const trendingItems = trending.items ?? [];
  const featuredSet =
    q || category
      ? list
      : featured.length
        ? featured
        : list.filter((p) => p.totalEpisodes > 0).slice(0, 8);

  return (
    <main className="listener-page">
      <header className="listener-header">
        <div>
          <span className="listener-eyebrow">
            {fa ? "کشف صداهای تازه" : "DISCOVER SOMETHING NEW"}
          </span>
          <h1>
            {q
              ? fa
                ? "نتایج جستجو"
                : "Search results"
              : fa
                ? "کاوش پادکست‌ها"
                : "Explore podcasts"}
          </h1>
          <p>
            {fa
              ? "داستان‌ها، ایده‌ها و گفتگوهایی برای شنیدن."
              : "Stories, ideas, and conversations worth your time."}
          </p>
        </div>
        <Link className="listener-action" href={`/${locale}/library`}>
          {fa ? "کتابخانه من" : "My library"}
        </Link>
      </header>
      <form className="explore-search" action={`/${locale}/explore`}>
        <label htmlFor="q">
          {fa ? "جستجو در پادکست‌ها" : "Search podcasts"}
        </label>
        <div>
          <input
            id="q"
            name="q"
            className="ui-input"
            defaultValue={q ?? ""}
            placeholder={
              fa ? "نام پادکست، سازنده یا موضوع" : "Podcast, creator, or topic"
            }
          />
          <button type="submit">{fa ? "جستجو" : "Search"}</button>
        </div>
      </form>
      <nav
        className="category-chips"
        aria-label={fa ? "دسته‌بندی‌ها" : "Categories"}
      >
        <Link
          href={`/${locale}/explore`}
          className={!category ? "selected" : ""}
        >
          {fa ? "همه" : "All"}
        </Link>
        {categories.map((c) => (
          <Link
            key={c.id}
            href={`/${locale}/explore?category=${c.slug}`}
            className={category === c.slug ? "selected" : ""}
          >
            {c.name}
          </Link>
        ))}
      </nav>
      {!q && !category ? (
        <DiscoveryHero
          podcasts={
            q || category ? featuredSet : popular.length ? popular : featuredSet
          }
          locale={loc}
        />
      ) : null}
      <section className="listener-section">
        <div className="listener-section-title">
          <div>
            <span>{fa ? "انتخاب سردبیر" : "EDITORIAL PICKS"}</span>
            <h2>{fa ? "منتخب‌ها" : "Featured podcasts"}</h2>
          </div>
        </div>
        <div className="media-rail">
          {featuredSet.map((p) => (
            <PodcastCard key={p.id} podcast={p} locale={loc} />
          ))}
        </div>
        {!list.length && (
          <div className="listener-empty">
            <h3>
              {fa
                ? "هنوز پادکستی در کاتالوگ نیست"
                : "The catalog is getting ready"}
            </h3>
            <p>
              {fa
                ? "به محض همگام‌سازی فیدهای RSS، پادکست‌ها اینجا نمایش داده می‌شوند."
                : "Podcasts will appear here as RSS feeds are synchronized."}
            </p>
          </div>
        )}
      </section>
      <section className="listener-section">
        <div className="listener-section-title">
          <div>
            <span>
              {fa ? "بر اساس شنیدن واقعی" : "BASED ON REAL LISTENING"}
            </span>
            <h2>{fa ? "محبوب در ۳۰ روز گذشته" : "Trending episodes"}</h2>
          </div>
        </div>
        <div className="media-rail media-rail--episodes">
          {trendingItems.map((e) => (
            <EpisodeCard key={e.id} episode={e} locale={loc} />
          ))}
        </div>
        {!trendingItems.length && (
          <p className="listener-muted">
            {fa
              ? "با شکل‌گیری داده‌های شنیدن، محبوب‌ترین قسمت‌ها نمایش داده می‌شوند."
              : "Trending appears once verified listening data is available."}
          </p>
        )}
      </section>
      <section className="listener-section">
        <div className="listener-section-title">
          <div>
            <span>{fa ? "ساخته‌شده توسط شنوندگان" : "MADE BY LISTENERS"}</span>
            <h2>{fa ? "پلی‌لیست‌های عمومی" : "Public playlists"}</h2>
          </div>
        </div>
        <div className="media-rail media-rail--creators">
          {publicPlaylists.map((p) => (
            <Link
              key={p.id}
              href={`/${locale}/playlists/${p.slug}`}
              className="playlist-card"
            >
              <strong>{p.title}</strong>
              <span>
                {p._count.items} episodes ·{" "}
                {p.user.profile?.displayName ?? "Listener"}
              </span>
            </Link>
          ))}
        </div>
        {!publicPlaylists.length && (
          <p className="listener-muted">
            {fa
              ? "هنوز پلی‌لیست عمومی منتشر نشده است."
              : "No public playlists have been shared yet."}
          </p>
        )}
      </section>
      <SocialDiscovery locale={locale} />
      <section className="listener-section">
        <div className="listener-section-title">
          <div>
            <span>{fa ? "تازه منتشرشده" : "JUST PUBLISHED"}</span>
            <h2>{fa ? "قسمت‌های تازه" : "Latest episodes"}</h2>
          </div>
        </div>
        <div className="discovery-new-ticker">
          <div className="discovery-new-ticker__track">
            {[...latest, ...latest].map((e, index) => (
              <EpisodeCard key={`${e.id}-${index}`} episode={e} locale={loc} />
            ))}
          </div>
        </div>
        {!latest.length && (
          <p className="listener-muted">
            {fa
              ? "قسمت تازه‌ای برای نمایش وجود ندارد."
              : "No recent episodes yet."}
          </p>
        )}
      </section>
    </main>
  );
}
