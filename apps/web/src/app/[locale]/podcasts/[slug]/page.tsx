import type { Metadata } from "next";
import Link from "next/link";
import { PodcastSubscriptionButton } from "@/components/listener-actions";
import { EpisodeCard } from "@/components/episode-card";
import { formatCount } from "@/lib/format";

const API = (
  process.env.API_BASE_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  "http://localhost:4000/api/v1"
).replace(/\/$/, "");
type Podcast = {
  id: string;
  title: string;
  slug: string;
  description?: string | null | undefined;
  author?: string | null | undefined;
  coverImageUrl?: string | null | undefined;
  totalEpisodes: number;
  categories?: { category: { name: string; slug: string } }[];
  creator?: {
    profile?: { displayName: string; handle: string | null } | null;
  } | null;
  episodes: {
    id: string;
    title: string;
    durationSeconds?: number | null | undefined;
    publishedAt?: string | null | undefined;
    imageUrl?: string | null | undefined;
  }[];
};
async function load(slug: string): Promise<Podcast | null> {
  const r = await fetch(`${API}/catalog/podcasts/${encodeURIComponent(slug)}`, {
    cache: "no-store",
  });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Podcast request failed (${r.status})`);
  return (await r.json()).data ?? null;
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const p = await load((await params).slug);
  return p
    ? {
        title: `${p.title} | Castaminofen`,
        description: p.description ?? `Listen to ${p.title}.`,
        openGraph: {
          title: p.title,
          description: p.description ?? undefined,
          images: p.coverImageUrl ? [p.coverImageUrl] : [],
        },
      }
    : { title: "Podcast not found" };
}
export default async function PodcastPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const loc = locale === "fa" ? "fa" : "en";
  const p = await load(slug);
  const communityGroup = p
    ? await fetch(`${API}/groups/podcast/${encodeURIComponent(p.id)}`, {
        cache: "no-store",
      })
        .then(async (response) =>
          response.ok
            ? ((await response.json()).data as {
                id: string;
                name: string;
                _count: { members: number };
              } | null)
            : null,
        )
        .catch(() => null)
    : null;
  if (!p)
    return (
      <main className="listener-page">
        <h1>{loc === "fa" ? "پادکست پیدا نشد" : "Podcast not found"}</h1>
        <Link href={`/${locale}/explore`}>
          {loc === "fa" ? "کاوش پادکست‌ها" : "Explore"}
        </Link>
      </main>
    );
  return (
    <main className="listener-page">
      <Link className="listener-back" href={`/${locale}/explore`}>
        ← {loc === "fa" ? "کاوش" : "Explore"}
      </Link>
      <header className="detail-header">
        {p.coverImageUrl ? (
          <img src={p.coverImageUrl} alt="" />
        ) : (
          <div className="detail-placeholder">C.</div>
        )}
        <div>
          <span className="listener-eyebrow">
            {loc === "fa" ? "پادکست" : "PODCAST"}
          </span>
          <h1>{p.title}</h1>
          <p>{p.author}</p>
          {p.creator?.profile?.handle && (
            <p>
              <Link href={`/${locale}/creators/${p.creator.profile.handle}`}>
                {p.creator.profile.displayName}
              </Link>
            </p>
          )}
          <p>{p.description}</p>
          <small>
            {formatCount(p.totalEpisodes, locale)}{" "}
            {loc === "fa" ? "قسمت" : "episodes"}
          </small>
          {p.categories?.length ? (
            <nav
              className="category-chips detail-categories"
              aria-label={
                loc === "fa" ? "دسته‌بندی‌های پادکست" : "Podcast categories"
              }
            >
              {p.categories.map(({ category }) => (
                <Link
                  key={category.slug}
                  href={`/${locale}/explore?category=${encodeURIComponent(category.slug)}`}
                >
                  {category.name}
                </Link>
              ))}
            </nav>
          ) : null}
          <div className="detail-actions">
            <PodcastSubscriptionButton podcastId={p.id} locale={loc} />
            {communityGroup && (
              <Link
                className="listener-secondary-action"
                href={`/${locale}/groups/${communityGroup.id}`}
              >
                {loc === "fa"
                  ? "انجمن شنوندگان این پادکست"
                  : "Podcast community"}{" "}
                · {communityGroup._count.members}
              </Link>
            )}
          </div>
        </div>
      </header>
      <section className="listener-section">
        <div className="podcast-episode-heading">
          <div>
            <span className="listener-eyebrow">
              {loc === "fa" ? "کتابخانه صوتی" : "AUDIO LIBRARY"}
            </span>
            <h2>{loc === "fa" ? "تمام قسمت‌ها" : "All episodes"}</h2>
          </div>
          <span>
            {formatCount(p.totalEpisodes, loc)}{" "}
            {loc === "fa" ? "قسمت" : "episodes"}
          </span>
        </div>
        <div className="podcast-episode-list">
          {p.episodes.map((e) => (
            <EpisodeCard
              key={e.id}
              locale={loc}
              episode={{
                id: e.id,
                title: e.title,
                durationSeconds: e.durationSeconds,
                publishedAt: e.publishedAt,
                imageUrl: e.imageUrl,
                podcast: {
                  title: p.title,
                  slug: p.slug,
                  coverImageUrl: p.coverImageUrl,
                  author: p.author,
                },
              }}
            />
          ))}
        </div>
        {!p.episodes.length && (
          <p className="listener-muted">
            {loc === "fa"
              ? "هنوز قسمتی منتشر نشده است."
              : "No published episodes yet."}
          </p>
        )}
      </section>
    </main>
  );
}
