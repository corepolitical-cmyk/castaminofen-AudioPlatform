"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bookmark, MessageCircle } from "lucide-react";
import { authenticatedRequest } from "@/lib/auth-api";
import { useAuthStore } from "@/lib/auth-store";
type SavedPost = {
  id: string;
  body: string;
  createdAt: string;
  author: { profile?: { displayName: string } | null };
  _count: { comments: number };
};
export function SavedSocialPosts({ locale }: { locale: "fa" | "en" }) {
  const fa = locale === "fa";
  const user = useAuthStore((s) => s.user);
  const [items, setItems] = useState<SavedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    authenticatedRequest<{ items: SavedPost[] }>("/social/me/saved-posts")
      .then((x) => setItems(x.items))
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Unable to load saved posts"),
      )
      .finally(() => setLoading(false));
  }, [user?.id]);
  async function remove(id: string) {
    try {
      await authenticatedRequest(`/social/posts/${id}/save`, {
        method: "DELETE",
      });
      setItems((rows) => rows.filter((x) => x.id !== id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to remove saved post");
    }
  }
  if (!user)
    return (
      <main className="listener-page">
        <h1>{fa ? "ورود لازم است" : "Sign in required"}</h1>
        <Link href={`/${locale}/login`}>{fa ? "ورود" : "Sign in"}</Link>
      </main>
    );
  return (
    <main className="listener-page community-page">
      <Link className="listener-back" href={`/${locale}/community`}>
        ← {fa ? "بازگشت به فید" : "Back to community"}
      </Link>
      <header className="listener-header">
        <div>
          <span className="listener-eyebrow">CASTAMINOFEN / LIBRARY</span>
          <h1>{fa ? "پست‌های ذخیره‌شده" : "Saved posts"}</h1>
          <p>
            {fa
              ? "پست‌هایی که برای بازگشت بعدی ذخیره کرده‌اید."
              : "Posts you saved to revisit later."}
          </p>
        </div>
        <Bookmark size={28} />
      </header>
      {error && <p className="listener-error">{error}</p>}
      {loading ? (
        <div className="dashboard-inline-loading" />
      ) : items.length ? (
        items.map((item) => (
          <article className="social-post-card" key={item.id}>
            <header className="social-post-author">
              <strong>
                {item.author.profile?.displayName ??
                  (fa ? "کاربر" : "Listener")}
              </strong>
              <small>
                {new Date(item.createdAt).toLocaleDateString(locale)}
              </small>
            </header>
            <Link
              className="social-post-body social-post-body-link"
              href={`/${locale}/community/posts/${item.id}`}
            >
              {item.body}
            </Link>
            <footer className="social-post-actions">
              <Link href={`/${locale}/community/posts/${item.id}`}>
                <MessageCircle size={15} /> {item._count.comments}
              </Link>
              <button onClick={() => void remove(item.id)}>
                {fa ? "حذف از ذخیره‌ها" : "Remove saved"}
              </button>
            </footer>
          </article>
        ))
      ) : (
        <p className="listener-muted">
          {fa
            ? "هنوز پستی ذخیره نکرده‌اید."
            : "You have not saved any posts yet."}
        </p>
      )}
    </main>
  );
}
