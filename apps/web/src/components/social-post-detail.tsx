"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Heart,
  MessageCircle,
  Repeat2,
  Send,
  ShieldAlert,
} from "lucide-react";
import { authenticatedRequest } from "@/lib/auth-api";
import { useAuthStore } from "@/lib/auth-store";

type Post = {
  id: string;
  body: string;
  createdAt: string;
  isLiked: boolean;
  isSaved: boolean;
  isReposted: boolean;
  author: {
    id: string;
    profile?: { displayName: string; handle?: string | null } | null;
  };
  episode?: { id: string; title: string; podcast: { title: string } } | null;
  podcast?: { title: string; slug: string } | null;
  playlist?: { title: string; slug: string; _count: { items: number } } | null;
  _count: { likes: number; comments: number; reposts: number };
};
type Comment = {
  id: string;
  body: string;
  author: {
    id: string;
    profile?: { displayName: string; handle?: string | null } | null;
  };
  myReaction?: string | null;
  replies?: Comment[];
};
export function SocialPostDetail({
  locale,
  postId,
}: {
  locale: "fa" | "en";
  postId: string;
}) {
  const fa = locale === "fa";
  const user = useAuthStore((s) => s.user);
  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [draft, setDraft] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replying, setReplying] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function load() {
    setLoading(true);
    setError("");
    try {
      const [p, c] = await Promise.all([
        authenticatedRequest<Post>(`/social/posts/${postId}`),
        authenticatedRequest<Comment[]>(`/social/posts/${postId}/comments`),
      ]);
      setPost(p);
      setComments(c);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load post");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (user) void load();
    else setLoading(false);
  }, [user?.id, postId]);
  async function like() {
    if (!post) return;
    setBusy(true);
    try {
      await authenticatedRequest(`/social/posts/${post.id}/like`, {
        method: post.isLiked ? "DELETE" : "POST",
      });
      setPost({
        ...post,
        isLiked: !post.isLiked,
        _count: {
          ...post._count,
          likes: post._count.likes + (post.isLiked ? -1 : 1),
        },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!post) return;
    try {
      await authenticatedRequest(`/social/posts/${post.id}/save`, {
        method: post.isSaved ? "DELETE" : "POST",
      });
      setPost({ ...post, isSaved: !post.isSaved });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    }
  }
  async function repost() {
    if (!post) return;
    const comment = post.isReposted
      ? ""
      : window.prompt(
          fa ? "توضیح بازنشر (اختیاری):" : "Add a note (optional):",
        );
    if (comment === null) return;
    try {
      await authenticatedRequest(`/social/posts/${post.id}/repost`, {
        method: post.isReposted ? "DELETE" : "POST",
        ...(post.isReposted
          ? {}
          : { body: JSON.stringify({ comment: comment.slice(0, 500) }) }),
      });
      setPost({
        ...post,
        isReposted: !post.isReposted,
        _count: {
          ...post._count,
          reposts: post._count.reposts + (post.isReposted ? -1 : 1),
        },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Repost failed");
    }
  }
  async function comment(parentId?: string) {
    const text = (parentId ? replyDrafts[parentId] : draft)?.trim();
    if (!text || !post) return;
    try {
      const created = await authenticatedRequest<Comment>(
        `/social/posts/${post.id}/comments`,
        {
          method: "POST",
          body: JSON.stringify({
            body: text,
            ...(parentId ? { parentId } : {}),
          }),
        },
      );
      if (parentId)
        setComments((old) =>
          old.map((x) =>
            x.id === parentId
              ? { ...x, replies: [...(x.replies ?? []), created] }
              : x,
          ),
        );
      else setComments((old) => [...old, created]);
      setDraft("");
      setReplyDrafts((old) => ({ ...old, [parentId ?? ""]: "" }));
      setReplying(null);
      setPost({
        ...post,
        _count: { ...post._count, comments: post._count.comments + 1 },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Comment failed");
    }
  }
  async function report() {
    if (!post) return;
    const reason = window.prompt(
      fa ? "دلیل گزارش پست:" : "Why are you reporting this post?",
    );
    if (!reason?.trim()) return;
    try {
      await authenticatedRequest("/social/reports", {
        method: "POST",
        body: JSON.stringify({
          targetType: "POST",
          targetId: post.id,
          reason: reason.slice(0, 80),
        }),
      });
      setError(fa ? "گزارش شما ثبت شد." : "Report submitted.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Report failed");
    }
  }
  if (!user)
    return (
      <main className="listener-page">
        <h1>
          {fa ? "برای مشاهده پست وارد شوید" : "Sign in to view this post"}
        </h1>
        <Link href={`/${locale}/login`}>{fa ? "ورود" : "Sign in"}</Link>
      </main>
    );
  return (
    <main className="listener-page community-page">
      <Link className="listener-back" href={`/${locale}/community`}>
        <ArrowLeft size={16} />
        {fa ? "بازگشت به فید" : "Back to community"}
      </Link>
      {loading ? (
        <div className="dashboard-inline-loading" />
      ) : error && !post ? (
        <p className="listener-error">{error}</p>
      ) : post ? (
        <>
          <article className="social-post-card social-post-detail">
            <header className="social-post-author">
              <div>
                <strong>
                  {post.author.profile?.handle ? (
                    <Link
                      href={`/${locale}/profiles/${post.author.profile.handle}`}
                    >
                      {post.author.profile.displayName ??
                        (fa ? "کاربر" : "Listener")}
                    </Link>
                  ) : (
                    (post.author.profile?.displayName ??
                    (fa ? "کاربر" : "Listener"))
                  )}
                </strong>
                <small>
                  {post.author.profile?.handle
                    ? `@${post.author.profile.handle} · `
                    : ""}
                  {new Date(post.createdAt).toLocaleString(locale, {
                    dateStyle: "long",
                    timeStyle: "short",
                  })}
                </small>
              </div>
              <button
                className="social-report"
                onClick={() => void report()}
                title={fa ? "گزارش" : "Report"}
              >
                <ShieldAlert size={16} />
              </button>
            </header>
            <p className="social-post-body">{post.body}</p>
            {post.episode ? (
              <Link
                className="social-audio-attachment"
                href={`/${locale}/episodes/${post.episode.id}`}
              >
                <strong>{post.episode.title}</strong>
                <span>{post.episode.podcast.title}</span>
              </Link>
            ) : null}
            {post.podcast ? (
              <Link
                className="social-audio-attachment"
                href={`/${locale}/podcasts/${post.podcast.slug}`}
              >
                {post.podcast.title}
              </Link>
            ) : null}
            {post.playlist ? (
              <Link
                className="social-audio-attachment"
                href={`/${locale}/playlists/${post.playlist.slug}`}
              >
                {post.playlist.title} · {post.playlist._count.items}{" "}
                {fa ? "قسمت" : "episodes"}
              </Link>
            ) : null}
            <footer className="social-post-actions">
              <button
                className={post.isLiked ? "is-active" : ""}
                disabled={busy}
                onClick={() => void like()}
              >
                <Heart size={16} />
                {post._count.likes}
              </button>
              <button
                className={post.isSaved ? "is-active" : ""}
                onClick={() => void save()}
              >
                <Bookmark size={16} />
                {fa ? "ذخیره" : "Save"}
              </button>
              <button
                className={post.isReposted ? "is-active" : ""}
                onClick={() => void repost()}
              >
                <Repeat2 size={16} />
                {post._count.reposts}
              </button>
              <span>
                <MessageCircle size={16} /> {post._count.comments}
              </span>
            </footer>
          </article>
          <section className="social-comments">
            <h2>{fa ? "دیدگاه‌ها" : "Comments"}</h2>
            <div className="social-comment-compose">
              <input
                value={draft}
                maxLength={1200}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={fa ? "دیدگاه خود را بنویسید…" : "Write a comment…"}
              />
              <button disabled={!draft.trim()} onClick={() => void comment()}>
                <Send size={15} />
              </button>
            </div>
            {comments.map((item) => (
              <article className="social-comment-thread" key={item.id}>
                <div className="social-comment">
                  <strong>
                    {item.author.profile?.handle ? (
                      <Link
                        href={`/${locale}/profiles/${item.author.profile.handle}`}
                      >
                        {item.author.profile.displayName ??
                          (fa ? "کاربر" : "Listener")}
                      </Link>
                    ) : (
                      (item.author.profile?.displayName ??
                      (fa ? "کاربر" : "Listener"))
                    )}
                  </strong>
                  <p>{item.body}</p>
                  <button
                    className="social-reply-trigger"
                    onClick={() =>
                      setReplying(replying === item.id ? null : item.id)
                    }
                  >
                    {fa ? "پاسخ" : "Reply"}
                  </button>
                </div>
                {item.replies?.map((reply) => (
                  <div
                    className="social-comment social-comment-reply"
                    key={reply.id}
                  >
                    <strong>
                      {reply.author.profile?.handle ? (
                        <Link
                          href={`/${locale}/profiles/${reply.author.profile.handle}`}
                        >
                          {reply.author.profile.displayName ??
                            (fa ? "کاربر" : "Listener")}
                        </Link>
                      ) : (
                        (reply.author.profile?.displayName ??
                        (fa ? "کاربر" : "Listener"))
                      )}
                    </strong>
                    <p>{reply.body}</p>
                  </div>
                ))}
                {replying === item.id ? (
                  <div className="social-comment-compose">
                    <input
                      value={replyDrafts[item.id] ?? ""}
                      onChange={(e) =>
                        setReplyDrafts((old) => ({
                          ...old,
                          [item.id]: e.target.value,
                        }))
                      }
                      maxLength={1200}
                    />
                    <button
                      disabled={!replyDrafts[item.id]?.trim()}
                      onClick={() => void comment(item.id)}
                    >
                      <Send size={14} />
                    </button>
                  </div>
                ) : null}
              </article>
            ))}
          </section>
        </>
      ) : null}
      {error && post ? (
        <p className="listener-error" role="status">
          {error}
        </p>
      ) : null}
    </main>
  );
}
