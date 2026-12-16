import Link from "next/link";
import { Search } from "lucide-react";
const API = (
  process.env.API_BASE_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  "http://localhost:4000/api/v1"
).replace(/\/$/, "");
type Results = {
  podcasts: {
    id: string;
    title: string;
    slug: string;
    author: string | null;
    coverImageUrl: string | null;
    totalEpisodes: number;
  }[];
  episodes: {
    id: string;
    title: string;
    podcast: { title: string; slug: string };
  }[];
  users: {
    id: string;
    displayName: string;
    handle: string | null;
    avatarKey: string | null;
  }[];
  groups: {
    id: string;
    name: string;
    slug: string;
    _count: { members: number };
  }[];
};
async function search(q: string): Promise<Results> {
  if (q.trim().length < 2)
    return { podcasts: [], episodes: [], users: [], groups: [] };
  try {
    const r = await fetch(`${API}/catalog/search?q=${encodeURIComponent(q)}`, {
      cache: "no-store",
    });
    return r.ok
      ? (await r.json()).data
      : { podcasts: [], episodes: [], users: [], groups: [] };
  } catch {
    return { podcasts: [], episodes: [], users: [], groups: [] };
  }
}
export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { locale } = await params;
  const fa = locale === "fa";
  const q = (await searchParams).q?.trim() ?? "";
  const data = await search(q);
  const total =
    data.podcasts.length +
    data.episodes.length +
    data.users.length +
    data.groups.length;
  return (
    <main className="listener-page unified-search-page">
      <header className="listener-header">
        <div>
          <span className="listener-eyebrow">
            {fa ? "جستجوی یکپارچه" : "UNIFIED DISCOVERY"}
          </span>
          <h1>{fa ? "نتایج جستجو" : "Search results"}</h1>
          <p>
            {q
              ? `${fa ? "نتایج برای" : "Results for"} «${q}»`
              : fa
                ? "نام اپیزود، کاربر یا گروه را جستجو کنید."
                : "Search episodes, people and groups."}
          </p>
        </div>
      </header>
      <form className="explore-search" action={`/${locale}/search`}>
        <label htmlFor="unified-search">
          {fa ? "جستجو در همه بخش‌ها" : "Search everything"}
        </label>
        <div>
          <input
            id="unified-search"
            name="q"
            defaultValue={q}
            minLength={2}
            maxLength={80}
            placeholder={
              fa ? "نام، عبارت یا کلمه کلیدی…" : "Name, phrase or keyword…"
            }
          />
          <button type="submit">
            <Search size={16} />
            {fa ? "جستجو" : "Search"}
          </button>
        </div>
      </form>
      {q.length >= 2 && (
        <p className="listener-muted">
          {total.toLocaleString(locale)} {fa ? "نتیجه" : "results"}
        </p>
      )}
      {q.length >= 2 && !total && (
        <div className="listener-empty">
          <h3>{fa ? "نتیجه‌ای پیدا نشد" : "No results found"}</h3>
          <p>
            {fa
              ? "عبارت دیگری را امتحان کنید."
              : "Try a different search phrase."}
          </p>
        </div>
      )}
      {data.podcasts.length > 0 && (
        <section className="listener-section">
          <h2>{fa ? "پادکست‌ها" : "Podcasts"}</h2>
          <div className="simple-list">
            {data.podcasts.map((x) => (
              <Link key={x.id} href={`/${locale}/podcasts/${x.slug}`}>
                <strong>{x.title}</strong>
                <span>
                  {x.author ?? ""} · {x.totalEpisodes}{" "}
                  {fa ? "قسمت" : "episodes"}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {data.episodes.length > 0 && (
        <section className="listener-section">
          <h2>{fa ? "اپیزودها" : "Episodes"}</h2>
          <div className="simple-list">
            {data.episodes.map((x) => (
              <Link key={x.id} href={`/${locale}/episodes/${x.id}`}>
                <strong>{x.title}</strong>
                <span>{x.podcast.title}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {data.users.length > 0 && (
        <section className="listener-section">
          <h2>{fa ? "کاربران" : "People"}</h2>
          <div className="simple-list">
            {data.users
              .filter((x) => x.handle)
              .map((x) => (
                <Link key={x.id} href={`/${locale}/profiles/${x.handle}`}>
                  <strong>{x.displayName}</strong>
                  <span>@{x.handle}</span>
                </Link>
              ))}
          </div>
        </section>
      )}
      {data.groups.length > 0 && (
        <section className="listener-section">
          <h2>{fa ? "گروه‌ها" : "Groups"}</h2>
          <div className="simple-list">
            {data.groups.map((x) => (
              <Link key={x.id} href={`/${locale}/groups/${x.id}`}>
                <strong>{x.name}</strong>
                <span>
                  {x._count.members} {fa ? "عضو" : "members"}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
