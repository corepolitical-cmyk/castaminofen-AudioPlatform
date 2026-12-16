"use client";
import { useEffect, useState } from "react";
import { authenticatedRequest } from "@/lib/auth-api";
type Blocked = {
  id: string;
  profile: { displayName: string; handle: string | null } | null;
  blockedAt: string;
};
export function BlockedUsersManager({ locale }: { locale: "fa" | "en" }) {
  const fa = locale === "fa";
  const [items, setItems] = useState<Blocked[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  async function load() {
    try {
      const data = await authenticatedRequest<{ items: Blocked[] }>(
        "/social/me/blocked",
      );
      setItems(data.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load blocked users");
    } finally {
      setReady(true);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function unblock(id: string) {
    setBusy(id);
    setError("");
    try {
      await authenticatedRequest(`/social/users/${id}/block`, {
        method: "DELETE",
      });
      setItems((old) => old.filter((x) => x.id !== id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to unblock user");
    } finally {
      setBusy(null);
    }
  }
  return (
    <section className="blocked-users-manager">
      <h3>{fa ? "کاربران مسدودشده" : "Blocked users"}</h3>
      {!ready ? (
        <p>{fa ? "در حال بارگذاری…" : "Loading…"}</p>
      ) : items.length ? (
        items.map((item) => (
          <div className="blocked-user-row" key={item.id}>
            <span>
              <strong>
                {item.profile?.displayName ??
                  (fa ? "کاربر حذف‌شده" : "Unavailable user")}
              </strong>
              {item.profile?.handle ? (
                <small>@{item.profile.handle}</small>
              ) : null}
            </span>
            <button
              type="button"
              disabled={busy === item.id}
              onClick={() => void unblock(item.id)}
            >
              {busy === item.id ? "…" : fa ? "رفع مسدودسازی" : "Unblock"}
            </button>
          </div>
        ))
      ) : (
        <p className="listener-muted">
          {fa ? "فهرست مسدودشده‌ها خالی است." : "You have not blocked anyone."}
        </p>
      )}
      {error ? <small className="listener-error">{error}</small> : null}
    </section>
  );
}
