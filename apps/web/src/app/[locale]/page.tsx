import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, AudioLines, Headphones, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import {
  catalogGet,
  type CatalogCategory,
  type CatalogEpisode,
  type CatalogPlaylist,
  type CatalogPodcast,
} from "@/lib/catalog";
import { PodcastCard } from "@/components/podcast-card";
import { EpisodeCard } from "@/components/episode-card";
import { HomePersonal } from "@/components/home-personal";
import { formatCount } from "@/lib/format";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations();
  const fa = locale === "fa";
  const loc = locale === "fa" ? "fa" : "en";
  const [featured, allPodcasts, latest, trending, categories, publicPlaylists] =
    await Promise.all([
      catalogGet<CatalogPodcast[]>("/catalog/podcasts/featured?limit=8", []),
      catalogGet<{ items: CatalogPodcast[] }>("/catalog/podcasts?limit=12", {
        items: [],
      }),
      catalogGet<{ items: CatalogEpisode[] }>(
        "/catalog/episodes/latest?limit=8",
        { items: [] },
      ),
      catalogGet<{ items: CatalogEpisode[] }>(
        "/catalog/episodes/trending?limit=8",
        { items: [] },
      ),
      catalogGet<CatalogCategory[]>("/catalog/categories", []),
      catalogGet<CatalogPlaylist[]>("/catalog/playlists", []),
    ]);
  const homePodcasts = featured.length ? featured : (allPodcasts.items ?? []);
  const featuredLead = homePodcasts[0];
  const featuredRest = homePodcasts.slice(1, 5);
  const creators = Array.from(
    new Map(
      (allPodcasts.items ?? [])
        .filter((p) => p.author)
        .map((p) => [p.author!, p]),
    ).values(),
  ).slice(0, 8);

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            {t("home.eyebrow")}
          </div>
          <h1>
            {t("home.title")
              .split("\n")
              .map((line, i) => (
                <span key={i}>{line}</span>
              ))}
          </h1>
          <p className="hero-description">{t("home.description")}</p>
          <div className="hero-actions">
            <Link className="button-primary" href={`/${locale}/explore`}>
              {t("home.explore")}{" "}
              <ArrowUpRight size={17} className="icon-flip" />
            </Link>
            <Link className="button-quiet" href={`/${locale}/dashboard`}>
              {fa ? "داشبورد شنونده" : "Listener dashboard"}
            </Link>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-mascot">
            <Image
              src="/brand/mobile-logo.png"
              alt=""
              width={640}
              height={640}
              priority
            />
          </div>
          <div className="art-spark spark-one">
            <Sparkles size={16} />
          </div>
          <div className="art-spark spark-two" />
        </div>
        <div className="hero-index">
          <span>01</span>
          <span className="index-line" />
          <span>{fa ? "کشف" : "DISCOVER"}</span>
        </div>
      </section>

      <HomePersonal locale={loc} />

      <section className="section-block">
        <div className="section-heading">
          <div>
            <div className="eyebrow muted">
              {fa ? "منتخب برای شما" : "CURATED FOR YOU"}
            </div>
            <h2>{t("home.featured")}</h2>
            <p>{t("home.featuredDescription")}</p>
          </div>
          <Link href={`/${locale}/explore`} className="section-count">
            {fa ? "مشاهده همه" : "VIEW ALL"} ↗
          </Link>
        </div>
        {featuredLead ? (
          <div className="home-featured">
            <PodcastCard
              podcast={featuredLead}
              locale={loc}
              variant="featured"
            />
            {featuredRest.length ? (
              <div className="media-rail">
                {featuredRest.map((p) => (
                  <PodcastCard key={p.id} podcast={p} locale={loc} />
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="feature-panel">
            <div className="feature-symbol">
              <AudioLines size={30} />
            </div>
            <div className="feature-text">
              <span className="feature-kicker">
                {fa ? "انتخاب کستامینوفن" : "THE CASTAMINOFEN EDIT"}
              </span>
              <h3>{t("home.comingSoon")}</h3>
              <p>
                {fa
                  ? "به محض انتشار محتوای عمومی، منتخب‌ها در این بخش نمایش داده می‌شوند."
                  : "Featured podcasts will appear here as public content is published."}
              </p>
            </div>
            <div className="feature-decoration">C.</div>
          </div>
        )}
      </section>

      <section className="section-block">
        <div className="section-heading compact">
          <div>
            <div className="eyebrow muted">
              {fa ? "بر اساس شنیدن واقعی" : "BASED ON REAL LISTENING"}
            </div>
            <h2>{fa ? "قسمت‌های پرطرفدار" : "Trending episodes"}</h2>
          </div>
          <Link href={`/${locale}/explore`} className="section-count">
            {fa ? "کاوش" : "EXPLORE"} ↗
          </Link>
        </div>
        {trending.items?.length ? (
          <div className="media-rail media-rail--episodes">
            {trending.items.map((e) => (
              <EpisodeCard key={e.id} episode={e} locale={loc} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <p>
              {fa
                ? "با شکل‌گیری داده‌های شنیدن، محبوب‌ترین قسمت‌ها نمایش داده می‌شوند."
                : "Trending appears once verified listening data is available."}
            </p>
          </div>
        )}
      </section>

      <section className="section-block recent-block">
        <div className="section-heading compact">
          <div>
            <div className="eyebrow muted">
              {fa ? "تازه‌های جریان محتوا" : "FRESH FROM THE FEED"}
            </div>
            <h2>{t("home.recent")}</h2>
          </div>
          <Link href={`/${locale}/explore`} className="section-count">
            {fa ? "کاوش" : "EXPLORE"} ↗
          </Link>
        </div>
        {latest.items?.length ? (
          <div className="media-rail media-rail--episodes">
            {latest.items.map((e) => (
              <EpisodeCard key={e.id} episode={e} locale={loc} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon">
              <Headphones size={22} />
            </div>
            <p>{t("home.empty")}</p>
          </div>
        )}
      </section>

      {categories.length ? (
        <section className="section-block">
          <div className="section-heading compact">
            <div>
              <div className="eyebrow muted">{fa ? "موضوعات" : "TOPICS"}</div>
              <h2>{fa ? "دسته‌بندی‌ها" : "Categories"}</h2>
            </div>
          </div>
          <nav
            className="category-chips"
            aria-label={fa ? "دسته‌بندی‌ها" : "Categories"}
          >
            {categories.map((c) => (
              <Link key={c.id} href={`/${locale}/explore?category=${c.slug}`}>
                {c.name}
              </Link>
            ))}
          </nav>
        </section>
      ) : null}

      <section className="section-block">
        <div className="section-heading compact">
          <div>
            <div className="eyebrow muted">
              {fa ? "ساخته‌شده توسط شنوندگان" : "MADE BY LISTENERS"}
            </div>
            <h2>{fa ? "پلی‌لیست‌های منتخب" : "Curated playlists"}</h2>
          </div>
        </div>
        {publicPlaylists.length ? (
          <div className="media-rail media-rail--creators">
            {publicPlaylists.map((p) => (
              <Link
                key={p.id}
                href={`/${locale}/playlists/${p.slug}`}
                className="playlist-card"
              >
                <strong>{p.title}</strong>
                <small>
                  {formatCount(p._count.items, locale)}{" "}
                  {fa ? "قسمت" : "episodes"} ·{" "}
                  {p.user.profile?.displayName ?? (fa ? "شنونده" : "Listener")}
                </small>
              </Link>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <p>
              {fa
                ? "هنوز پلی‌لیست عمومی منتشر نشده است."
                : "No public playlists have been shared yet."}
            </p>
          </div>
        )}
      </section>

      {creators.length ? (
        <section className="section-block">
          <div className="section-heading compact">
            <div>
              <div className="eyebrow muted">
                {fa ? "صداهایی برای دنبال کردن" : "VOICES TO FOLLOW"}
              </div>
              <h2>{fa ? "سازندگان پرتکرار" : "Popular creators"}</h2>
            </div>
          </div>
          <div className="media-rail media-rail--creators">
            {creators.map((p) => (
              <Link
                key={p.id}
                href={`/${locale}/explore?q=${encodeURIComponent(p.author ?? "")}`}
                className="creator-chip"
              >
                <strong>{p.author}</strong>
                <small>{p.title}</small>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
