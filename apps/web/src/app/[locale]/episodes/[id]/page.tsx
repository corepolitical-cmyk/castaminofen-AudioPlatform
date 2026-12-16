import type { Metadata } from "next";
import Link from "next/link";
import {
  EpisodeFavoriteButton,
  TrackedAudioPlayer,
} from "@/components/listener-actions";
import { EpisodeCommunity } from "@/components/episode-community";
import { EpisodeReactions } from "@/components/episode-reactions";
import { ShareEpisodeButton } from "@/components/share-episode-button";
const API = (
  process.env.API_BASE_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  "http://localhost:4000/api/v1"
).replace(/\/$/, "");
type Episode = {
  title: string;
  description?: string | null | undefined;
  audioUrl?: string | null | undefined;
  durationSeconds?: number | null | undefined;
  imageUrl?: string | null | undefined;
  podcast: {
    title: string;
    slug: string;
    coverImageUrl?: string | null | undefined;
    author?: string | null | undefined;
  };
};
async function load(id: string): Promise<Episode | null> {
  const r = await fetch(`${API}/catalog/episodes/${encodeURIComponent(id)}`, {
    next: { revalidate: 15 },
  });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Episode request failed (${r.status})`);
  return (await r.json()).data ?? null;
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const e = await load((await params).id);
  return e
    ? {
        title: `${e.title} | Castaminofen`,
        description: e.description ?? `Listen to ${e.title}.`,
        openGraph: {
          title: e.title,
          description: e.description ?? undefined,
          images: e.imageUrl ? [e.imageUrl] : [],
        },
      }
    : { title: "Episode not found" };
}
export default async function EpisodePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const { locale, id } = await params;
  const query = await searchParams;
  const requestedStart =
    query.t && /^\d+$/.test(query.t) ? Number(query.t) : undefined;
  const loc = locale === "fa" ? "fa" : "en";
  const e = await load(id);
  if (!e)
    return (
      <main className="listener-page">
        <h1>{loc === "fa" ? "قسمت پیدا نشد" : "Episode not found"}</h1>
        <Link href={`/${locale}/explore`}>
          {loc === "fa" ? "کاوش پادکست‌ها" : "Explore"}
        </Link>
      </main>
    );
  const art = e.imageUrl || e.podcast.coverImageUrl;
  return (
    <main className="listener-page">
      <Link
        className="listener-back"
        href={`/${locale}/podcasts/${e.podcast.slug}`}
      >
        {loc === "fa" ? "← بازگشت به پادکست" : "← " + e.podcast.title}
      </Link>
      <header className="detail-header">
        {art ? (
          <img src={art} alt="" />
        ) : (
          <div className="detail-placeholder">♫</div>
        )}
        <div>
          <span className="listener-eyebrow">
            {loc === "fa" ? "قسمت" : "EPISODE"}
          </span>
          <h1>{e.title}</h1>
          <p>
            {e.podcast.title} · {e.podcast.author}
          </p>
          <p>{e.description}</p>
          <div className="detail-actions">
            <EpisodeFavoriteButton episodeId={id} locale={loc} />
            <ShareEpisodeButton title={e.title} locale={loc} />
          </div>
        </div>
      </header>
      {e.audioUrl ? (
        <TrackedAudioPlayer
          episodeId={id}
          audioUrl={e.audioUrl}
          durationSeconds={e.durationSeconds}
          locale={loc}
          title={e.title}
          podcastTitle={e.podcast.title}
          podcastSlug={e.podcast.slug}
          artworkUrl={art}
          author={e.podcast.author}
          startAtSeconds={
            requestedStart !== undefined &&
            requestedStart <= (e.durationSeconds ?? Number.MAX_SAFE_INTEGER)
              ? requestedStart
              : undefined
          }
        />
      ) : (
        <p className="listener-muted">
          {loc === "fa"
            ? "فایل صوتی این قسمت در دسترس نیست."
            : "Audio is not available for this episode."}
        </p>
      )}
      <EpisodeReactions episodeId={id} locale={loc} />
      <EpisodeCommunity
        episodeId={id}
        locale={loc}
        durationSeconds={e.durationSeconds}
        podcastAuthor={e.podcast.author}
      />
    </main>
  );
}
