"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { authenticatedRequest } from "@/lib/auth-api";

type Person = {
  id: string;
  displayName: string;
  handle: string | null;
  bio: string | null;
  avatarKey: string | null;
  score?: number;
  sharedInterests?: number;
  reason?: string;
};
type Podcast = {
  id: string;
  title: string;
  slug: string;
  author: string | null;
  coverImageUrl: string | null;
  totalEpisodes: number;
  reason?: string;
  matchedCategories?: { name: string; slug: string }[];
};
type Playlist = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  user: { profile: { displayName: string } | null };
  _count: { items: number; socialPosts: number };
};
type Group = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  _count: { members: number };
};
type SearchResult = { users: Person[]; groups: Group[] };
type TrendingPost = {
  id: string;
  body: string;
  createdAt: string;
  author: {
    profile: {
      displayName: string;
      handle: string | null;
      avatarKey?: string | null;
    };
  };
  popularityScore: number;
};
const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/$/, "");
type Category = {
  id: string;
  name: string;
  slug: string;
  _count: { podcasts: number; groups: number };
};

export function SocialDiscovery({ locale }: { locale: string }) {
  const fa = locale === "fa";
  const [people, setPeople] = useState<Person[]>([]);
  const [podcasts, setPodcasts] = useState<Podcast[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [trendingPosts, setTrendingPosts] = useState<TrendingPost[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      authenticatedRequest<{ items: Person[] }>(
        "/social/discover/users?limit=8",
      ),
      authenticatedRequest<{ items: Podcast[] }>(
        "/social/discover/podcasts?limit=8",
      ),
      authenticatedRequest<Playlist[]>("/social/discover/playlists?limit=8"),
      authenticatedRequest<{ items: Group[] }>("/groups?limit=8"),
      authenticatedRequest<TrendingPost[]>("/social/discover/posts?limit=8"),
      authenticatedRequest<Category[]>("/social/discover/categories"),
    ])
      .then(([p, a, l, g, t, c]) => {
        if (!active) return;
        setPeople(p.items ?? []);
        setPodcasts(a.items ?? []);
        setPlaylists(l ?? []);
        setGroups(g.items ?? []);
        setTrendingPosts(t ?? []);
        setCategories(c ?? []);
      })
      .catch(() => {
        if (active)
          setError(
            fa
              ? "برای نمایش پیشنهادها وارد حساب شوید."
              : "Sign in to see personalized discovery.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fa]);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.trim().length < 2) {
      setResults(null);
      return;
    }
    try {
      setResults(
        await authenticatedRequest<SearchResult>(
          `/social/search?q=${encodeURIComponent(query.trim())}`,
        ),
      );
      setError("");
    } catch {
      setError(fa ? "جستجو انجام نشد." : "Search failed.");
    }
  }

  return (
    <section
      className="listener-section"
      aria-labelledby="social-discovery-title"
    >
      <div className="listener-section-title">
        <div>
          <span>{fa ? "اجتماع شنوندگان" : "LISTENER COMMUNITY"}</span>
          <h2 id="social-discovery-title">
            {fa ? "کشف اجتماعی و پیشنهاد هوشمند" : "Social discovery"}
          </h2>
        </div>
      </div>
      <form className="explore-search" onSubmit={search}>
        <label htmlFor="social-q">
          {fa ? "جستجوی افراد و گروه‌ها" : "Search people and groups"}
        </label>
        <div>
          <input
            id="social-q"
            className="ui-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            minLength={2}
            maxLength={80}
            placeholder={
              fa ? "نام یا شناسه کاربری گروه" : "Name, handle, or group"
            }
          />
          <button type="submit">{fa ? "جستجو" : "Search"}</button>
        </div>
      </form>
      {error && (
        <p className="listener-muted" role="status">
          {error}
        </p>
      )}
      {results && (
        <div className="media-rail media-rail--creators">
          {results.users.map((person) => (
            <Link
              key={person.id}
              href={`/${locale}/profiles/${person.handle ?? person.id}`}
              className="creator-person-card"
            >
              <span className="creator-person-card__avatar">
                <span>{person.displayName.slice(0, 1).toUpperCase()}</span>
                {person.avatarKey && person.handle ? (
                  <img
                    src={`${API}/profiles/${encodeURIComponent(person.handle)}/avatar?v=${encodeURIComponent(person.avatarKey)}`}
                    alt=""
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                ) : null}
              </span>
              <span className="creator-person-card__copy">
                <strong>{person.displayName}</strong>
                <small>@{person.handle ?? person.id}</small>
              </span>
            </Link>
          ))}
          {results.groups.map((group) => (
            <Link
              key={group.id}
              href={`/${locale}/groups/${group.id}`}
              className="playlist-card"
            >
              <strong>{group.name}</strong>
              <span>
                {group._count.members} {fa ? "عضو" : "members"}
              </span>
            </Link>
          ))}
          {!results.users.length && !results.groups.length && (
            <p className="listener-muted">
              {fa ? "نتیجه‌ای پیدا نشد." : "No results found."}
            </p>
          )}
        </div>
      )}
      {loading ? (
        <p className="listener-muted">
          {fa ? "در حال بارگذاری پیشنهادها…" : "Loading recommendations…"}
        </p>
      ) : (
        <>
          <div className="listener-section-title">
            <div>
              <span>{fa ? "علایق مشترک" : "SHARED INTERESTS"}</span>
              <h3>{fa ? "افراد پیشنهادی" : "People to follow"}</h3>
            </div>
          </div>
          <div className="media-rail media-rail--creators">
            {people.map((person) => (
              <Link
                key={person.id}
                href={`/${locale}/profiles/${person.handle ?? person.id}`}
                className="creator-person-card"
              >
                <span className="creator-person-card__avatar">
                  <span>{person.displayName.slice(0, 1).toUpperCase()}</span>
                  {person.avatarKey && person.handle ? (
                    <img
                      src={`${API}/profiles/${encodeURIComponent(person.handle)}/avatar?v=${encodeURIComponent(person.avatarKey)}`}
                      alt=""
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : null}
                </span>
                <span className="creator-person-card__copy">
                  <strong>{person.displayName}</strong>
                  <small>
                    {person.sharedInterests
                      ? `${person.sharedInterests} ${fa ? "علاقه مشترک" : "shared interests"}`
                      : fa
                        ? "عضو فعال اجتماع"
                        : "Community member"}
                  </small>
                </span>
              </Link>
            ))}
          </div>
          <div className="listener-section-title">
            <div>
              <span>{fa ? "متناسب با علایق" : "FOR YOUR INTERESTS"}</span>
              <h3>{fa ? "پادکست‌های پیشنهادی" : "Recommended podcasts"}</h3>
            </div>
          </div>
          <div className="media-rail">
            {podcasts.map((podcast) => (
              <Link
                key={podcast.id}
                href={`/${locale}/podcasts/${podcast.slug}`}
                className="playlist-card"
              >
                <strong>{podcast.title}</strong>
                <span>
                  {podcast.author ?? (fa ? "پادکست" : "Podcast")} ·{" "}
                  {podcast.totalEpisodes} {fa ? "قسمت" : "episodes"}
                </span>
                <span>
                  {podcast.matchedCategories?.map((c) => c.name).join("، ")}
                </span>
              </Link>
            ))}
          </div>
          <div className="listener-section-title">
            <div>
              <span>{fa ? "محبوب میان شنوندگان" : "COMMUNITY FAVORITES"}</span>
              <h3>{fa ? "پلی‌لیست‌های محبوب" : "Popular playlists"}</h3>
            </div>
          </div>
          <div className="media-rail media-rail--creators">
            {playlists.map((playlist) => (
              <Link
                key={playlist.id}
                href={`/${locale}/playlists/${playlist.slug}`}
                className="playlist-card"
              >
                <strong>{playlist.title}</strong>
                <span>
                  {playlist.user.profile?.displayName ?? "Listener"} ·{" "}
                  {playlist._count.items} {fa ? "قسمت" : "episodes"}
                </span>
              </Link>
            ))}
          </div>
          <div className="listener-section-title">
            <div>
              <span>{fa ? "تعامل اجتماعی" : "SOCIAL ENGAGEMENT"}</span>
              <h3>{fa ? "پست‌های ترند" : "Trending posts"}</h3>
            </div>
            <Link href={`/${locale}/community`}>
              {fa ? "اجتماع" : "Community"}
            </Link>
          </div>
          <div className="media-rail media-rail--creators">
            {trendingPosts.map((post) => (
              <Link
                key={post.id}
                href={`/${locale}/community/posts/${post.id}`}
                className="creator-person-card"
              >
                <span className="creator-person-card__avatar">
                  <span>
                    {post.author.profile.displayName.slice(0, 1).toUpperCase()}
                  </span>
                  {post.author.profile.avatarKey &&
                  post.author.profile.handle ? (
                    <img
                      src={`${API}/profiles/${encodeURIComponent(post.author.profile.handle)}/avatar?v=${encodeURIComponent(post.author.profile.avatarKey)}`}
                      alt=""
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : null}
                </span>
                <span className="creator-person-card__copy">
                  <strong>{post.author.profile.displayName}</strong>
                  <small>
                    {post.popularityScore}{" "}
                    {fa ? "امتیاز تعامل" : "engagement score"} ·{" "}
                    {post.body.slice(0, 70)}
                  </small>
                </span>
              </Link>
            ))}
          </div>
          <div className="listener-section-title">
            <div>
              <span>{fa ? "موضوعات" : "TOPICS"}</span>
              <h3>{fa ? "دسته‌بندی اجتماعات" : "Community topics"}</h3>
            </div>
            <Link href={`/${locale}/groups`}>
              {fa ? "همه گروه‌ها" : "All groups"}
            </Link>
          </div>
          <div className="category-chips">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/${locale}/groups?categoryId=${category.id}`}
              >
                {category.name} · {category._count.groups}
              </Link>
            ))}
          </div>
          <div className="listener-section-title">
            <div>
              <span>{fa ? "موضوعات گفتگو" : "TOPIC COMMUNITIES"}</span>
              <h3>{fa ? "گروه‌های فعال" : "Discover groups"}</h3>
            </div>
            <Link href={`/${locale}/groups`}>
              {fa ? "همه گروه‌ها" : "All groups"}
            </Link>
          </div>
          <div className="media-rail media-rail--creators">
            {groups.map((group) => (
              <Link
                key={group.id}
                href={`/${locale}/groups/${group.id}`}
                className="playlist-card"
              >
                <strong>{group.name}</strong>
                <span>
                  {group._count.members} {fa ? "عضو" : "members"}
                </span>
              </Link>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
