"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { authenticatedRequest } from "@/lib/auth-api";
import { useAuthStore } from "@/lib/auth-store";
import { usePlayerStore, type PlayerTrack } from "@/lib/player-store";
import {
  listOfflineEpisodes,
  removeOfflineEpisode,
  type OfflineEpisode,
} from "@/lib/offline-audio";

type HistoryRow = {
  id: string;
  startedAt: string;
  listenedSeconds: number;
  episode: {
    id: string;
    title: string;
    slug: string;
    durationSeconds?: number | null;
    podcast: { title: string; slug: string; coverImageUrl?: string | null };
  };
};
type LibraryData = {
  subscriptions: {
    podcast: {
      id: string;
      title: string;
      slug: string;
      coverImageUrl?: string | null;
      author?: string | null;
    };
  }[];
  favorites: {
    episode: {
      id: string;
      title: string;
      slug: string;
      podcast: { title: string; slug: string; coverImageUrl?: string | null };
    };
  }[];
  history: HistoryRow[];
  playlists: {
    id: string;
    title: string;
    slug: string;
    visibility: string;
    _count: { items: number };
  }[];
};
export function ListenerLibrary({ locale }: { locale: "en" | "fa" }) {
  const fa = locale === "fa";
  const [data, setData] = useState<LibraryData | null>(null);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyHasMore, setHistoryHasMore] = useState(false);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [shareConsent, setShareConsent] = useState(false);
  const [sharingHistoryId, setSharingHistoryId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [offlineEpisodes, setOfflineEpisodes] = useState<OfflineEpisode[]>([]);
  const [expandedRails, setExpandedRails] = useState<Record<string, boolean>>(
    {},
  );
  const initialized = useAuthStore((s) => s.initialized);
  const user = useAuthStore((s) => s.user);
  async function load() {
    try {
      setError("");
      const [library, history, privacy] = await Promise.all([
        authenticatedRequest<LibraryData>("/listener/library"),
        authenticatedRequest<{
          items: HistoryRow[];
          pagination: { page: number; pages: number };
        }>("/listener/history?page=1&limit=20"),
        authenticatedRequest<{
          shareListeningActivity?: boolean;
          visibility?: "PUBLIC" | "PRIVATE";
          showActivity?: boolean;
        }>("/social/me/profile"),
      ]);
      setShareConsent(
        Boolean(
          privacy.shareListeningActivity &&
            privacy.visibility === "PUBLIC" &&
            privacy.showActivity,
        ),
      );
      setData({ ...library, history: history.items });
      setHistoryPage(1);
      setHistoryHasMore(history.pagination.pages > 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load library");
    }
  }
  async function loadMoreHistory() {
    if (historyBusy || !historyHasMore) return;
    setHistoryBusy(true);
    try {
      const next = historyPage + 1;
      const result = await authenticatedRequest<{
        items: HistoryRow[];
        pagination: { page: number; pages: number };
      }>(`/listener/history?page=${next}&limit=20`);
      setData((current) =>
        current
          ? { ...current, history: [...current.history, ...result.items] }
          : current,
      );
      setHistoryPage(next);
      setHistoryHasMore(next < result.pagination.pages);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load more history");
    } finally {
      setHistoryBusy(false);
    }
  }
  useEffect(() => {
    const refresh = () => setOfflineEpisodes(listOfflineEpisodes());
    refresh();
    window.addEventListener("castaminofen:offline-updated", refresh);
    return () =>
      window.removeEventListener("castaminofen:offline-updated", refresh);
  }, []);
  useEffect(() => {
    if (initialized && user) void load();
  }, [initialized, user?.id]);
  async function removeOffline(item: OfflineEpisode) {
    try {
      await removeOfflineEpisode(item.id, item.audioUrl);
      setOfflineEpisodes(listOfflineEpisodes());
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to remove offline episode",
      );
    }
  }
  function playOffline(item: OfflineEpisode) {
    const track: PlayerTrack = {
      id: item.id,
      title: item.title,
      podcastTitle: item.podcastTitle,
      podcastSlug: item.podcastSlug,
      audioUrl: item.audioUrl,
      artworkUrl: item.artworkUrl,
      author: item.author,
      creatorName: item.creatorName,
      durationSeconds: item.durationSeconds,
    };
    void usePlayerStore.getState().loadTrack(track, { autoplay: true });
  }
  async function createPlaylist(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      await authenticatedRequest("/listener/playlists", {
        method: "POST",
        body: JSON.stringify({ title: title.trim(), visibility: "PRIVATE" }),
      });
      setTitle("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create playlist");
    } finally {
      setBusy(false);
    }
  }
  async function shareListening(item: HistoryRow) {
    setSharingHistoryId(item.id);
    setError("");
    setNotice("");
    try {
      await authenticatedRequest(
        `/social/me/listening-history/${item.id}/share`,
        {
          method: "POST",
          body: JSON.stringify({
            body: fa
              ? `در حال گوش‌دادن به «${item.episode.title}» بودم.`
              : `I listened to “${item.episode.title}”.`,
          }),
        },
      );
      setNotice(
        fa
          ? "فعالیت انتخابی در فید اجتماعی منتشر شد."
          : "Selected listening activity shared to your feed.",
      );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : fa
            ? "ابتدا اجازه انتشار فعالیت شنیداری را در تنظیمات حریم خصوصی فعال کنید."
            : "Enable listening activity sharing in privacy settings first.",
      );
    } finally {
      setSharingHistoryId(null);
    }
  }
  async function removeFavorite(id: string) {
    try {
      await authenticatedRequest(`/listener/episodes/${id}/favorite`, {
        method: "DELETE",
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    }
  }
  if (!initialized)
    return (
      <main className="listener-page">
        <p>{fa ? "در حال بارگذاری…" : "Loading your library…"}</p>
      </main>
    );
  if (!user)
    return (
      <main className="listener-page">
        <h1>{fa ? "کتابخانه شما" : "Your library"}</h1>
        <section className="listener-section" id="offline-downloads">
          <h2>
            {fa
              ? "دانلودهای آفلاین این دستگاه"
              : "Offline downloads on this device"}
          </h2>
          <div className="simple-list">
            {offlineEpisodes.map((item) => (
              <div key={item.id}>
                <button
                  type="button"
                  className="offline-play-button"
                  onClick={() => playOffline(item)}
                >
                  {fa ? "پخش" : "Play"}
                </button>
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.podcastTitle}</small>
                </span>
                <button type="button" onClick={() => void removeOffline(item)}>
                  {fa ? "حذف" : "Remove"}
                </button>
              </div>
            ))}
          </div>
          {!offlineEpisodes.length ? (
            <p className="listener-muted">
              {fa
                ? "هنوز قسمتی برای گوش دادن آفلاین ذخیره نشده است."
                : "No episodes have been saved for offline listening yet."}
            </p>
          ) : null}
        </section>
        <p>
          {fa
            ? "برای دسترسی به اشتراک‌ها، پلی‌لیست‌ها و تاریخچه شنیدن وارد حساب شوید."
            : "Sign in to access subscriptions, playlists and listening history."}
        </p>
        <Link className="listener-action" href={`/${locale}/login`}>
          {fa ? "ورود" : "Sign in"}
        </Link>
      </main>
    );
  return (
    <main className="listener-page">
      <header className="listener-header">
        <div>
          <span className="listener-eyebrow">
            {fa ? "فضای شخصی شما" : "YOUR LISTENING SPACE"}
          </span>
          <h1>{fa ? "کتابخانه من" : "My library"}</h1>
          <p>
            {fa
              ? "اشتراک‌ها، قسمت‌های ذخیره‌شده و پلی‌لیست‌های شما."
              : "Subscriptions, saved episodes, listening history, and playlists."}
          </p>
        </div>
      </header>
      {error && (
        <p className="listener-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="listener-success" role="status">
          {notice}
        </p>
      )}
      <section
        className="listener-section library-media-section"
        id="offline-downloads"
      >
        <h2>
          {fa
            ? "دانلودهای آفلاین این دستگاه"
            : "Offline downloads on this device"}
        </h2>
        <div className="library-media-rail">
          {offlineEpisodes.map((item) => (
            <article className="library-media-card" key={item.id}>
              <button
                type="button"
                className="library-media-card-play"
                onClick={() => playOffline(item)}
              >
                <span className="library-media-art">
                  {item.artworkUrl ? (
                    <img src={item.artworkUrl} alt="" loading="lazy" />
                  ) : (
                    <span>♫</span>
                  )}
                </span>
                <strong>{item.title}</strong>
                <small>{item.podcastTitle}</small>
              </button>
              <button
                className="library-card-remove"
                type="button"
                onClick={() => void removeOffline(item)}
              >
                {fa ? "حذف" : "Remove"}
              </button>
            </article>
          ))}
        </div>
        {!offlineEpisodes.length ? (
          <p className="listener-muted">
            {fa
              ? "قسمت‌های ذخیره‌شده برای گوش دادن بدون اینترنت اینجا نمایش داده می‌شوند."
              : "Episodes saved for offline listening will appear here."}
          </p>
        ) : null}
      </section>
      <section className="listener-section library-media-section">
        <div className="library-section-heading">
          <h2>{fa ? "پادکست‌های دنبال‌شده" : "Subscriptions"}</h2>
          {(data?.subscriptions.length ?? 0) > 4 && (
            <button
              type="button"
              onClick={() =>
                setExpandedRails((v) => ({
                  ...v,
                  subscriptions: !v.subscriptions,
                }))
              }
            >
              {expandedRails.subscriptions
                ? fa
                  ? "نمایش کمتر"
                  : "Show less"
                : fa
                  ? "نمایش بیشتر"
                  : "Show more"}
            </button>
          )}
        </div>
        <div
          className={`library-media-rail ${expandedRails.subscriptions ? "is-expanded" : ""}`}
        >
          {data?.subscriptions
            .slice(0, expandedRails.subscriptions ? undefined : 12)
            .map((x) => (
              <Link
                className="library-media-card"
                key={x.podcast.id}
                href={`/${locale}/podcasts/${x.podcast.slug}`}
              >
                <span className="library-media-art">
                  {x.podcast.coverImageUrl ? (
                    <img src={x.podcast.coverImageUrl} alt="" loading="lazy" />
                  ) : (
                    <span>{x.podcast.title.slice(0, 1)}</span>
                  )}
                </span>
                <strong>{x.podcast.title}</strong>
                <small>{x.podcast.author ?? (fa ? "پادکست" : "Podcast")}</small>
              </Link>
            ))}
        </div>
        {!data?.subscriptions.length && (
          <p className="listener-muted">
            {fa
              ? "هنوز پادکستی دنبال نمی‌کنید."
              : "You have not subscribed to any podcasts yet."}
          </p>
        )}
      </section>
      <section className="listener-section library-media-section">
        <div className="library-section-heading">
          <h2>{fa ? "قسمت‌های موردعلاقه" : "Favorite episodes"}</h2>
          {(data?.favorites.length ?? 0) > 4 && (
            <button
              type="button"
              onClick={() =>
                setExpandedRails((v) => ({ ...v, favorites: !v.favorites }))
              }
            >
              {expandedRails.favorites
                ? fa
                  ? "نمایش کمتر"
                  : "Show less"
                : fa
                  ? "نمایش بیشتر"
                  : "Show more"}
            </button>
          )}
        </div>
        <div
          className={`library-media-rail ${expandedRails.favorites ? "is-expanded" : ""}`}
        >
          {data?.favorites
            .slice(0, expandedRails.favorites ? undefined : 12)
            .map((x) => (
              <article className="library-media-card" key={x.episode.id}>
                <Link href={`/${locale}/episodes/${x.episode.id}`}>
                  <span className="library-media-art">
                    {x.episode.podcast.coverImageUrl ? (
                      <img
                        src={x.episode.podcast.coverImageUrl}
                        alt=""
                        loading="lazy"
                      />
                    ) : (
                      <span>♫</span>
                    )}
                  </span>
                  <strong>{x.episode.title}</strong>
                  <small>{x.episode.podcast.title}</small>
                </Link>
                <button
                  className="library-card-remove"
                  type="button"
                  onClick={() => void removeFavorite(x.episode.id)}
                >
                  {fa ? "حذف" : "Remove"}
                </button>
              </article>
            ))}
        </div>
        {!data?.favorites.length && (
          <p className="listener-muted">
            {fa ? "هنوز قسمتی ذخیره نکرده‌اید." : "No favorite episodes yet."}
          </p>
        )}
      </section>
      <section className="listener-section">
        <h2>{fa ? "پلی‌لیست‌های من" : "My playlists"}</h2>
        <form className="playlist-create" onSubmit={createPlaylist}>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            placeholder={fa ? "نام پلی‌لیست جدید" : "New playlist name"}
            aria-label={fa ? "نام پلی‌لیست" : "Playlist name"}
          />
          <button disabled={busy || !title.trim()}>
            {busy
              ? fa
                ? "در حال ساخت…"
                : "Creating…"
              : fa
                ? "ساخت پلی‌لیست"
                : "Create playlist"}
          </button>
        </form>
        <div
          className={`library-media-rail ${expandedRails.playlists ? "is-expanded" : ""}`}
        >
          {data?.playlists
            .slice(0, expandedRails.playlists ? undefined : 12)
            .map((p) => (
              <Link
                className="library-media-card library-playlist-card"
                key={p.id}
                href={`/${locale}/library/playlists/${p.id}`}
              >
                <span className="library-media-art">
                  <span>♫</span>
                </span>
                <strong>{p.title}</strong>
                <small>
                  {p._count.items} {fa ? "قسمت" : "episodes"} · {p.visibility}
                </small>
              </Link>
            ))}
        </div>
        {(data?.playlists.length ?? 0) > 4 && (
          <button
            className="library-show-more"
            type="button"
            onClick={() =>
              setExpandedRails((v) => ({ ...v, playlists: !v.playlists }))
            }
          >
            {expandedRails.playlists
              ? fa
                ? "نمایش کمتر"
                : "Show less"
              : fa
                ? "نمایش بیشتر"
                : "Show more"}
          </button>
        )}
        {!data?.playlists.length && (
          <p className="listener-muted">
            {fa ? "پلی‌لیستی ایجاد نشده است." : "No playlists yet."}
          </p>
        )}
      </section>
      <section className="listener-section">
        <h2>{fa ? "تاریخچه شنیدن" : "Listening history"}</h2>
        <div className="library-media-rail">
          {data?.history.map((x) => (
            <article className="library-media-card" key={x.id}>
              <Link href={`/${locale}/episodes/${x.episode.id}`}>
                <span className="library-media-art">
                  {x.episode.podcast.coverImageUrl ? (
                    <img
                      src={x.episode.podcast.coverImageUrl}
                      alt=""
                      loading="lazy"
                    />
                  ) : (
                    <span>♫</span>
                  )}
                </span>
                <strong>{x.episode.title}</strong>
                <small>
                  {x.episode.podcast.title} ·{" "}
                  {Math.floor(x.listenedSeconds / 60)} {fa ? "دقیقه" : "min"}
                </small>
              </Link>
              <button
                className="library-card-remove"
                type="button"
                disabled={!shareConsent || sharingHistoryId === x.id}
                title={
                  !shareConsent
                    ? fa
                      ? "ابتدا اجازه انتشار فعالیت شنیداری را در تنظیمات فعال کنید."
                      : "Enable listening activity sharing in privacy settings first"
                    : ""
                }
                onClick={() => void shareListening(x)}
              >
                {sharingHistoryId === x.id
                  ? fa
                    ? "در حال انتشار…"
                    : "Sharing…"
                  : fa
                    ? "اشتراک"
                    : "Share"}
              </button>
            </article>
          ))}
        </div>
        {historyHasMore ? (
          <button
            type="button"
            className="listener-secondary-action"
            disabled={historyBusy}
            onClick={() => void loadMoreHistory()}
          >
            {historyBusy
              ? fa
                ? "در حال بارگذاری…"
                : "Loading…"
              : fa
                ? "نمایش موارد بیشتر"
                : "Load more"}
          </button>
        ) : null}
        {!shareConsent && (
          <p className="listener-muted">
            {fa
              ? "برای انتشار انتخابی، رضایت صریح را فعال کنید، پروفایل را عمومی نگه دارید و نمایش فعالیت اجتماعی را روشن کنید. تاریخچه شما خصوصی باقی می‌ماند."
              : "To share an individual event, enable explicit consent, keep your profile public, and allow profile activity. Your listening history remains private."}
          </p>
        )}
        {!data?.history.length && (
          <p className="listener-muted">
            {fa
              ? "تاریخچه شنیدن شما اینجا نمایش داده می‌شود."
              : "Your listening history will appear here."}
          </p>
        )}
      </section>
    </main>
  );
}
