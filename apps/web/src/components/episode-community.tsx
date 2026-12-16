"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { Heart, LoaderCircle, MessageCircle } from "lucide-react";
import { authenticatedRequest } from "@/lib/auth-api";
import { useAuthStore } from "@/lib/auth-store";
import { ReportButton } from "@/components/community-safety";
import { formatClock } from "@/lib/player-queue";
import { usePlayerStore } from "@/lib/player-store";

const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/$/, "");

type Person = {
  id: string;
  profile?: {
    displayName: string;
    handle?: string | null;
    avatarKey?: string | null;
  } | null;
};
type Comment = {
  id: string;
  body: string;
  timestampSeconds: number;
  createdAt: string;
  anchorCurrent: boolean;
  likedByMe?: boolean;
  author: Person;
  _count: { likes: number; replies: number };
  replies: { id: string; body: string; author: Person }[];
};
type Discussion = {
  id: string;
  title: string;
  body: string;
  startSeconds: number;
  endSeconds: number | null;
  createdAt: string;
  anchorCurrent: boolean;
  author: Person;
  _count: { replies: number };
  replies: { id: string; body: string; author: Person }[];
};

function Avatar({ person, fa }: { person: Person; fa: boolean }) {
  const handle = person.profile?.handle;
  const name = person.profile?.displayName ?? (fa ? "شنونده" : "Listener");
  const [failed, setFailed] = useState(false);
  if (handle && !failed) {
    return (
      <img
        className="sc-avatar"
        src={`${API}/profiles/${handle}/avatar`}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <span className="sc-avatar" aria-hidden="true">
      {name.slice(0, 1)}
    </span>
  );
}

function CommentComposer({
  fa,
  user,
  busy,
  playhead,
  value,
  onChange,
  onSubmit,
  disabledHint,
}: {
  fa: boolean;
  user: boolean;
  busy: boolean;
  playhead: number;
  value: string;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
  disabledHint: string;
}) {
  return (
    <form className="sc-composer" onSubmit={onSubmit}>
      <textarea
        value={value}
        maxLength={2000}
        disabled={!user || busy}
        placeholder={
          fa
            ? "نظرت درباره این لحظه چیست؟"
            : "What do you think about this moment?"
        }
        onChange={(event) => onChange(event.target.value)}
      />
      <div className="sc-composer-row">
        <button
          type="submit"
          className="listener-action"
          disabled={!user || busy || !value.trim()}
        >
          {busy ? <LoaderCircle size={14} className="player-spin" /> : null}
          {!user
            ? fa
              ? "برای کامنت وارد شوید"
              : "Sign in to comment"
            : fa
              ? "ثبت در"
              : "Comment at"}{" "}
          {formatClock(playhead)}
        </button>
        {!user ? (
          <small className="listener-muted">{disabledHint}</small>
        ) : null}
      </div>
    </form>
  );
}

export function EpisodeCommunity({
  episodeId,
  locale,
  durationSeconds,
  podcastAuthor,
}: {
  episodeId: string;
  locale: "fa" | "en";
  durationSeconds?: number | null | undefined;
  podcastAuthor?: string | null | undefined;
}) {
  const fa = locale === "fa";
  const user = useAuthStore((s) => s.user);
  const playerTime = usePlayerStore((s) =>
    s.track?.id === episodeId ? s.currentTime : 0,
  );
  const playerDuration = usePlayerStore((s) =>
    s.track?.id === episodeId ? s.duration : 0,
  );
  const commentsOpen = usePlayerStore((s) => s.commentsOpen);
  const [comments, setComments] = useState<Comment[]>([]);
  const [discussions, setDiscussions] = useState<Discussion[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [end, setEnd] = useState("");
  const [replyTarget, setReplyTarget] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [editingComment, setEditingComment] = useState("");
  const [editBody, setEditBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<"time" | "new">("time");
  const [likes, setLikes] = useState<
    Record<string, { liked: boolean; count: number }>
  >({});
  const [kb, setKb] = useState(0);

  const playhead = playerTime;

  const refresh = useCallback(
    async (before?: string) => {
      const query = before ? `?before=${encodeURIComponent(before)}` : "";
      const [c, d] = await Promise.all([
        fetch(`${API}/social/episodes/${episodeId}/comments${query}`).then(
          (r) => r.json(),
        ),
        before
          ? Promise.resolve(null)
          : fetch(`${API}/social/episodes/${episodeId}/discussions`).then((r) =>
              r.json(),
            ),
      ]);
      const items = (c.data?.items ?? []) as Comment[];
      setComments((prev) => {
        const merged = before
          ? [
              ...prev,
              ...items.filter((item) => !prev.some((p) => p.id === item.id)),
            ]
          : items;
        return merged;
      });
      setNextCursor(c.data?.nextCursor ? String(c.data.nextCursor) : null);
      if (d) setDiscussions(d.data ?? []);
      if (!before) {
        setLikes(
          Object.fromEntries(
            items.map((item) => [
              item.id,
              { liked: Boolean(item.likedByMe), count: item._count.likes },
            ]),
          ),
        );
      }
    },
    [episodeId],
  );

  useEffect(() => {
    setLoading(true);
    void refresh()
      .catch(() =>
        setError(
          fa
            ? "بارگذاری گفتگوها ناموفق بود."
            : "Could not load community content.",
        ),
      )
      .finally(() => setLoading(false));
  }, [refresh, fa]);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () =>
      setKb(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    vv.addEventListener("resize", onResize);
    return () => vv.removeEventListener("resize", onResize);
  }, []);

  const ordered = useMemo(() => {
    const copy = [...comments];
    if (sort === "new")
      copy.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
    else
      copy.sort(
        (a, b) =>
          a.timestampSeconds - b.timestampSeconds ||
          +new Date(a.createdAt) - +new Date(b.createdAt),
      );
    return copy;
  }, [comments, sort]);

  async function submitComment(e: FormEvent) {
    e.preventDefault();
    if (!user || !comment.trim()) return;
    setBusy(true);
    setError("");
    try {
      await authenticatedRequest(`/social/episodes/${episodeId}/comments`, {
        method: "POST",
        body: JSON.stringify({
          timestampSeconds: Math.floor(playhead),
          body: comment.trim(),
        }),
      });
      setComment("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }
  async function saveEdit(e: FormEvent, id: string) {
    e.preventDefault();
    if (!editBody.trim()) return;
    setBusy(true);
    try {
      await authenticatedRequest(`/social/comments/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ body: editBody.trim() }),
      });
      setEditingComment("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }
  async function deleteComment(id: string) {
    setBusy(true);
    try {
      await authenticatedRequest(`/social/comments/${id}`, {
        method: "DELETE",
      });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }
  async function submitReply(
    e: FormEvent,
    kind: "comment" | "discussion",
    id: string,
  ) {
    e.preventDefault();
    if (!user || !replyBody.trim()) return;
    setBusy(true);
    try {
      if (kind === "comment") {
        await authenticatedRequest(`/social/episodes/${episodeId}/comments`, {
          method: "POST",
          body: JSON.stringify({
            timestampSeconds: Math.floor(playhead),
            body: replyBody.trim(),
            parentId: id,
          }),
        });
      } else {
        await authenticatedRequest(`/social/discussions/${id}/replies`, {
          method: "POST",
          body: JSON.stringify({ body: replyBody.trim() }),
        });
      }
      setReplyBody("");
      setReplyTarget("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }
  async function submitDiscussion(e: FormEvent) {
    e.preventDefault();
    if (!user || !title.trim() || !topic.trim()) return;
    setBusy(true);
    setError("");
    try {
      await authenticatedRequest(`/social/episodes/${episodeId}/discussions`, {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          body: topic.trim(),
          startSeconds: Math.floor(playhead),
          ...(end.trim() ? { endSeconds: Number(end) } : {}),
        }),
      });
      setTitle("");
      setTopic("");
      setEnd("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }
  async function toggleLike(id: string) {
    if (!user) return;
    const current = likes[id] ?? {
      liked: false,
      count: comments.find((c) => c.id === id)?._count.likes ?? 0,
    };
    setLikes((prev) => ({
      ...prev,
      [id]: {
        liked: !current.liked,
        count: current.count + (current.liked ? -1 : 1),
      },
    }));
    try {
      await authenticatedRequest(`/social/comments/${id}/like`, {
        method: current.liked ? "DELETE" : "POST",
      });
    } catch {
      setLikes((prev) => ({ ...prev, [id]: current }));
    }
  }

  function seekTo(seconds: number, allowed: boolean) {
    if (!allowed) return;
    usePlayerStore.getState().seek(seconds);
    window.dispatchEvent(
      new CustomEvent("castaminofen:seek", { detail: seconds }),
    );
  }

  const duration = playerDuration || durationSeconds || 0;

  const list = (
    <div className="community-list sc-comments">
      {loading ? (
        <p className="listener-muted">
          {fa ? "در حال بارگذاری نظرات…" : "Loading comments…"}
        </p>
      ) : null}
      {!loading && !ordered.length ? (
        <p className="listener-muted">
          {fa
            ? "هنوز کامنتی ثبت نشده؛ اولین نفر باش."
            : "No comments yet. Start the conversation."}
        </p>
      ) : null}
      {ordered.map((c) => {
        const like = likes[c.id] ?? {
          liked: Boolean(c.likedByMe),
          count: c._count.likes,
        };
        const creator = Boolean(
          podcastAuthor && c.author.profile?.displayName === podcastAuthor,
        );
        return (
          <article className="sc-comment" key={c.id}>
            <Avatar person={c.author} fa={fa} />
            <div>
              <div className="sc-comment-head">
                <button
                  className="timestamp-link"
                  disabled={!c.anchorCurrent}
                  title={
                    !c.anchorCurrent
                      ? fa
                        ? "منبع صوتی تغییر کرده است"
                        : "Audio source has changed"
                      : undefined
                  }
                  onClick={() => seekTo(c.timestampSeconds, c.anchorCurrent)}
                >
                  {formatClock(c.timestampSeconds)}
                </button>
                <strong>
                  {c.author.profile?.handle ? (
                    <Link
                      href={`/${locale}/profiles/${c.author.profile.handle}`}
                    >
                      {c.author.profile.displayName}
                    </Link>
                  ) : (
                    (c.author.profile?.displayName ??
                    (fa ? "کاربر" : "Listener"))
                  )}
                </strong>
                {creator ? (
                  <span className="sc-badge">{fa ? "سازنده" : "Creator"}</span>
                ) : null}
              </div>
              <p>{c.body}</p>
              <small>
                <button
                  type="button"
                  className={`sc-like${like.liked ? " is-on" : ""}`}
                  disabled={!user}
                  onClick={() => void toggleLike(c.id)}
                  aria-pressed={like.liked}
                >
                  <Heart
                    size={12}
                    fill={like.liked ? "currentColor" : "none"}
                  />{" "}
                  {like.count}
                </button>
                {" · "}
                {c._count.replies} {fa ? "پاسخ" : "replies"}
              </small>
              {user?.id === c.author.id ? (
                <>
                  <button
                    className="community-reply-trigger"
                    onClick={() => {
                      setEditingComment(c.id);
                      setEditBody(c.body);
                    }}
                  >
                    {fa ? "ویرایش" : "Edit"}
                  </button>
                  <button
                    className="community-reply-trigger"
                    disabled={busy}
                    onClick={() => void deleteComment(c.id)}
                  >
                    {fa ? "حذف" : "Delete"}
                  </button>
                </>
              ) : null}
              {editingComment === c.id ? (
                <form
                  className="community-inline-reply"
                  onSubmit={(e) => void saveEdit(e, c.id)}
                >
                  <input
                    value={editBody}
                    onChange={(e) => setEditBody(e.target.value)}
                  />
                  <button disabled={busy || !editBody.trim()}>
                    {fa ? "ذخیره" : "Save"}
                  </button>
                </form>
              ) : null}
              {user ? (
                <>
                  <ReportButton
                    targetType="COMMENT"
                    targetId={c.id}
                    locale={locale}
                  />
                  <button
                    className="community-reply-trigger"
                    onClick={() =>
                      setReplyTarget(
                        replyTarget === `c:${c.id}` ? "" : `c:${c.id}`,
                      )
                    }
                  >
                    {fa ? "پاسخ" : "Reply"}
                  </button>
                </>
              ) : null}
              {c.replies?.map((r) => (
                <p className="community-nested-reply" key={r.id}>
                  <strong>
                    {r.author.profile?.handle ? (
                      <Link
                        href={`/${locale}/profiles/${r.author.profile.handle}`}
                      >
                        {r.author.profile.displayName}
                      </Link>
                    ) : (
                      (r.author.profile?.displayName ?? "Listener")
                    )}
                    :
                  </strong>{" "}
                  {r.body}
                </p>
              ))}
              {replyTarget === `c:${c.id}` ? (
                <form
                  className="community-inline-reply"
                  onSubmit={(e) => void submitReply(e, "comment", c.id)}
                >
                  <input
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder={fa ? "پاسخ شما" : "Your reply"}
                  />
                  <button disabled={busy || !replyBody.trim()}>
                    {fa ? "ارسال" : "Send"}
                  </button>
                </form>
              ) : null}
            </div>
          </article>
        );
      })}
      {nextCursor ? (
        <button
          className="listener-secondary-action"
          disabled={loadingMore}
          onClick={() => {
            setLoadingMore(true);
            void refresh(nextCursor).finally(() => setLoadingMore(false));
          }}
        >
          {loadingMore
            ? fa
              ? "در حال بارگذاری…"
              : "Loading…"
            : fa
              ? "نظرات بیشتر"
              : "Load more comments"}
        </button>
      ) : null}
    </div>
  );

  const composer = (
    <CommentComposer
      fa={fa}
      user={Boolean(user)}
      busy={busy}
      playhead={playhead}
      value={comment}
      onChange={setComment}
      onSubmit={submitComment}
      disabledHint={
        fa ? "برای ثبت نظر وارد شوید." : "Sign in to post a comment."
      }
    />
  );

  return (
    <section className="episode-community">
      <header className="community-heading">
        <div>
          <span className="listener-eyebrow">
            {fa ? "گفت‌وگوی شنوندگان" : "LISTENER COMMUNITY"}
          </span>
          <h2>{fa ? "نظرات و بحث‌ها" : "Comments & discussions"}</h2>
          <p>
            {fa
              ? "کامنت‌ها به زمان پخش وصل می‌شوند. نمودار موج واقعی در کاتالوگ موجود نیست؛ نشانگرها روی نوار پیشرفت هستند."
              : "Comments are anchored to playback time. No analyzed waveform exists in the catalog; markers sit on the progress bar."}
          </p>
        </div>
        <span className="community-playhead">{formatClock(playhead)}</span>
      </header>
      {error ? (
        <p className="listener-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="player-progress" style={{ marginBottom: 16 }}>
        <span className="player-time">{formatClock(playhead)}</span>
        <div className="player-progress-track" aria-hidden="true">
          <i
            className="player-progress-fill"
            style={{
              width: `${duration > 0 ? Math.min(100, (playhead / duration) * 100) : 0}%`,
            }}
          />
          {comments
            .filter((c) => c.anchorCurrent)
            .map((c) => (
              <button
                key={c.id}
                type="button"
                className="player-progress-marker"
                style={{
                  insetInlineStart: `${duration > 0 ? (c.timestampSeconds / Math.max(duration, 1)) * 100 : 0}%`,
                }}
                aria-label={formatClock(c.timestampSeconds)}
                onClick={() => seekTo(c.timestampSeconds, true)}
              />
            ))}
        </div>
        <span className="player-time">{formatClock(duration)}</span>
      </div>
      <button
        type="button"
        className="listener-action community-mobile-launch"
        onClick={() => usePlayerStore.getState().setCommentsOpen(true)}
      >
        <MessageCircle size={16} /> {fa ? "باز کردن نظرات" : "Open comments"}
      </button>
      <div className="community-columns">
        <div className="community-panel">
          <h3>{fa ? "کامنت زمان‌دار" : "Timestamped comments"}</h3>
          <p className="community-hint">
            {fa
              ? "کامنت به زمان فعلی پخش متصل می‌شود."
              : "Your comment is anchored to the current playback position."}
          </p>
          <div
            className="sc-sort"
            role="group"
            aria-label={fa ? "مرتب‌سازی" : "Sort comments"}
          >
            <button
              type="button"
              className={`player-chip${sort === "time" ? " is-on" : ""}`}
              onClick={() => setSort("time")}
            >
              {fa ? "زمان پخش" : "By time"}
            </button>
            <button
              type="button"
              className={`player-chip${sort === "new" ? " is-on" : ""}`}
              onClick={() => setSort("new")}
            >
              {fa ? "جدیدترین" : "Newest"}
            </button>
          </div>
          {composer}
          {list}
        </div>
        <div className="community-panel">
          <h3>{fa ? "بحث‌های اپیزود" : "Episode discussions"}</h3>
          <p className="community-hint">
            {fa
              ? "یک موضوع مستقل درباره یک لحظه یا بازه زمانی بساز."
              : "Open a dedicated thread around a moment or time range."}
          </p>
          <form className="community-form" onSubmit={submitDiscussion}>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              placeholder={fa ? "عنوان بحث" : "Discussion title"}
              disabled={!user || busy}
            />
            <textarea
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={3000}
              placeholder={
                fa
                  ? "موضوع بحث را توضیح بده..."
                  : "What would you like to discuss?"
              }
              disabled={!user || busy}
            />
            <label>
              {fa
                ? "پایان بازه (ثانیه، اختیاری)"
                : "Range end (seconds, optional)"}
              <input
                type="number"
                min={Math.floor(playhead)}
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                placeholder={fa ? "اختیاری" : "Optional"}
                disabled={!user || busy}
              />
            </label>
            <button disabled={!user || busy || !title.trim() || !topic.trim()}>
              {fa ? "شروع بحث از" : "Start discussion at"}{" "}
              {formatClock(playhead)}
            </button>
          </form>
          <div className="community-list">
            {discussions.map((d) => (
              <article className="community-discussion" key={d.id}>
                <button
                  className="timestamp-link"
                  disabled={!d.anchorCurrent}
                  title={
                    !d.anchorCurrent
                      ? fa
                        ? "منبع صوتی تغییر کرده است"
                        : "Audio source has changed"
                      : undefined
                  }
                  onClick={() => seekTo(d.startSeconds, d.anchorCurrent)}
                >
                  {formatClock(d.startSeconds)}
                  {d.endSeconds !== null ? `–${formatClock(d.endSeconds)}` : ""}
                </button>
                <strong>{d.title}</strong>
                <p>{d.body}</p>
                <small>
                  {d.author.profile?.handle ? (
                    <Link
                      href={`/${locale}/profiles/${d.author.profile.handle}`}
                    >
                      {d.author.profile.displayName}
                    </Link>
                  ) : (
                    (d.author.profile?.displayName ?? "Listener")
                  )}{" "}
                  · {d._count.replies} {fa ? "پاسخ" : "replies"}
                </small>
                {d.replies?.map((r) => (
                  <p className="community-nested-reply" key={r.id}>
                    <strong>
                      {r.author.profile?.handle ? (
                        <Link
                          href={`/${locale}/profiles/${r.author.profile.handle}`}
                        >
                          {r.author.profile.displayName}
                        </Link>
                      ) : (
                        (r.author.profile?.displayName ?? "Listener")
                      )}
                      :
                    </strong>{" "}
                    {r.body}
                  </p>
                ))}
                {user ? (
                  <>
                    <ReportButton
                      targetType="DISCUSSION"
                      targetId={d.id}
                      locale={locale}
                    />
                    <button
                      className="community-reply-trigger"
                      onClick={() =>
                        setReplyTarget(
                          replyTarget === `d:${d.id}` ? "" : `d:${d.id}`,
                        )
                      }
                    >
                      {fa ? "پاسخ" : "Reply"}
                    </button>
                  </>
                ) : null}
                {replyTarget === `d:${d.id}` ? (
                  <form
                    className="community-inline-reply"
                    onSubmit={(e) => void submitReply(e, "discussion", d.id)}
                  >
                    <input
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      placeholder={fa ? "پاسخ شما" : "Your reply"}
                    />
                    <button disabled={busy || !replyBody.trim()}>
                      {fa ? "ارسال" : "Send"}
                    </button>
                  </form>
                ) : null}
              </article>
            ))}
            {!discussions.length ? (
              <p className="listener-muted">
                {fa ? "هنوز بحثی ایجاد نشده است." : "No discussions yet."}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {commentsOpen ? (
        <>
          <button
            type="button"
            className="sc-sheet-backdrop"
            aria-label={fa ? "بستن نظرات" : "Close comments"}
            onClick={() => usePlayerStore.getState().setCommentsOpen(false)}
          />
          <div
            className="sc-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={fa ? "نظرات" : "Comments"}
            style={{ ["--player-kb" as string]: `${kb}px` }}
          >
            <div className="sc-sheet-head">
              <strong>{fa ? "نظرات زمان‌دار" : "Timed comments"}</strong>
              <button
                type="button"
                className="player-icon-btn"
                onClick={() => usePlayerStore.getState().setCommentsOpen(false)}
              >
                {fa ? "بستن" : "Close"}
              </button>
            </div>
            <div className="sc-sheet-body">{list}</div>
            <div className="sc-sheet-composer">{composer}</div>
          </div>
        </>
      ) : null}
    </section>
  );
}
