"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Users, Plus, Lock, Globe2, Headphones } from "lucide-react";
import { authenticatedRequest } from "@/lib/auth-api";
import { useAuthStore } from "@/lib/auth-store";
type Category = { id: string; name: string; slug: string };
type Group = {
  id: string;
  category?: Category | null;
  name: string;
  slug: string;
  description?: string | null;
  visibility: "PUBLIC" | "PRIVATE";
  isMember?: boolean;
  myRole?: string | null;
  podcast?: { title: string } | null;
  _count?: { members: number; posts: number };
};
export function GroupHub({ locale }: { locale: "fa" | "en" }) {
  const fa = locale === "fa";
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const [items, setItems] = useState<Group[]>([]);
  const [mine, setMine] = useState<Group[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [rules, setRules] = useState("");
  const [podcastId, setPodcastId] = useState("");
  const [visibility, setVisibility] = useState<"PUBLIC" | "PRIVATE">("PUBLIC");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [newGroupCategoryId, setNewGroupCategoryId] = useState("");
  const refresh = async (filter = selectedCategoryId) => {
    const [a, b, c] = await Promise.all([
      authenticatedRequest<{ items: Group[] }>(
        `/groups${filter ? `?categoryId=${encodeURIComponent(filter)}` : ""}`,
      ),
      authenticatedRequest<Group[]>("/groups/mine"),
      authenticatedRequest<Category[]>("/social/discover/categories"),
    ]);
    setItems(a.items);
    setMine(b);
    setCategories(c);
  };
  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get(
      "invite",
    );
    if (!user) {
      if (token) setInviteToken(token);
      return;
    }
    const activeToken = token || inviteToken;
    if (activeToken) {
      authenticatedRequest<{ groupId: string }>("/groups/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token: activeToken }),
      })
        .then((x) => router.push(`/${locale}/groups/${x.groupId}`))
        .catch((e) =>
          setError(e instanceof Error ? e.message : "Invalid invitation"),
        );
      return;
    }
    const initialCategory =
      new URLSearchParams(window.location.search).get("categoryId") ?? "";
    setSelectedCategoryId(initialCategory);
    void refresh(initialCategory).catch((e) =>
      setError(e instanceof Error ? e.message : "Unable to load groups"),
    );
  }, [user?.id, locale, inviteToken]);
  async function create() {
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const g = await authenticatedRequest<Group>("/groups", {
        method: "POST",
        body: JSON.stringify({
          name,
          description,
          rules,
          visibility,
          ...(podcastId.trim() ? { podcastId: podcastId.trim() } : {}),
          ...(newGroupCategoryId ? { categoryId: newGroupCategoryId } : {}),
        }),
      });
      setName("");
      setDescription("");
      setRules("");
      setPodcastId("");
      setNewGroupCategoryId("");
      await refresh();
      window.location.assign(`/${locale}/groups/${g.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create group");
    } finally {
      setBusy(false);
    }
  }
  async function join(id: string) {
    setBusy(true);
    try {
      await authenticatedRequest(`/groups/${id}/join`, { method: "POST" });
      await refresh();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : fa
            ? "عضویت انجام نشد"
            : "Unable to join",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="listener-page community-page">
      <header className="listener-header">
        <div>
          <span className="listener-eyebrow">
            CASTAMINOFEN / LISTENER GROUPS
          </span>
          <h1>{fa ? "انجمن‌های شنوندگان" : "Listener communities"}</h1>
          <p>
            {fa
              ? "گروه‌هایی برای گفت‌وگو پیرامون پادکست‌ها و علایق مشترک."
              : "Small communities around podcasts and shared listening interests."}
          </p>
        </div>
        <Users size={32} />
      </header>
      {error && (
        <p className="listener-error" role="alert">
          {error}
        </p>
      )}
      {!user && (
        <section className="community-signin">
          <h2>
            {fa
              ? "برای مشاهده و عضویت وارد شوید"
              : "Sign in to discover groups"}
          </h2>
          <Link
            className="listener-action"
            href={`/${locale}/login${inviteToken ? `#invite=${encodeURIComponent(inviteToken)}` : ""}`}
          >
            {fa ? "ورود" : "Sign in"}
          </Link>
        </section>
      )}
      {user && (
        <section className="community-create">
          <h2>{fa ? "ساخت گروه جدید" : "Create a group"}</h2>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            placeholder={fa ? "نام گروه" : "Group name"}
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={1000}
            placeholder={fa ? "توضیح کوتاه گروه" : "Short description"}
          />
          <textarea
            value={rules}
            onChange={(e) => setRules(e.target.value)}
            maxLength={5000}
            placeholder={
              fa ? "قوانین گروه (اختیاری)" : "Group rules (optional)"
            }
          />
          <input
            value={podcastId}
            onChange={(e) => setPodcastId(e.target.value)}
            placeholder={
              fa
                ? "شناسه پادکست مرتبط (اختیاری)"
                : "Related podcast ID (optional)"
            }
          />
          <select
            value={newGroupCategoryId}
            onChange={(e) => setNewGroupCategoryId(e.target.value)}
          >
            <option value="">{fa ? "بدون دسته‌بندی" : "No category"}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={visibility}
            onChange={(e) =>
              setVisibility(e.target.value as "PUBLIC" | "PRIVATE")
            }
          >
            <option value="PUBLIC">{fa ? "عمومی" : "Public"}</option>
            <option value="PRIVATE">
              {fa ? "خصوصی؛ فقط با دعوت" : "Private · invite only"}
            </option>
          </select>
          <button
            className="listener-action"
            disabled={busy || !name.trim()}
            onClick={() => void create()}
          >
            <Plus size={16} />
            {fa ? "ایجاد گروه" : "Create group"}
          </button>
        </section>
      )}
      {mine.length > 0 && (
        <section className="community-group-section">
          <h2>{fa ? "گروه‌های من" : "Your groups"}</h2>
          <div className="community-group-grid">
            {mine.map((g) => (
              <GroupCard key={g.id} group={g} locale={locale} />
            ))}
          </div>
        </section>
      )}
      <section className="community-group-section">
        <h2>{fa ? "کشف انجمن‌ها" : "Discover groups"}</h2>
        <select
          aria-label={fa ? "فیلتر موضوعی گروه‌ها" : "Filter groups by topic"}
          value={selectedCategoryId}
          onChange={(e) => {
            setSelectedCategoryId(e.target.value);
            void refresh(e.target.value).catch((err) =>
              setError(
                err instanceof Error ? err.message : "Unable to filter groups",
              ),
            );
          }}
        >
          <option value="">{fa ? "همه موضوعات" : "All topics"}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="community-group-grid">
          {items.map((g) => (
            <article
              className="social-post-card community-group-card"
              key={g.id}
            >
              <div className="community-group-card-icon">
                <Users size={22} />
              </div>
              <div className="community-group-card-copy">
                <h3>
                  <Link href={`/${locale}/groups/${g.id}`}>{g.name}</Link>
                </h3>
                <p>
                  {g.description ||
                    (fa
                      ? "گروه گفت‌وگوی شنوندگان"
                      : "Listener discussion group")}
                </p>
                <small>
                  {g.visibility === "PRIVATE" ? (
                    <Lock size={12} />
                  ) : (
                    <Globe2 size={12} />
                  )}{" "}
                  {g.visibility === "PRIVATE"
                    ? fa
                      ? "خصوصی"
                      : "Private"
                    : fa
                      ? "عمومی"
                      : "Public"}{" "}
                  · {g._count?.members ?? 0} {fa ? "عضو" : "members"} ·{" "}
                  {g._count?.posts ?? 0} {fa ? "پست" : "posts"}
                </small>
                {g.category && <small>{g.category.name}</small>}
                {g.podcast && (
                  <small>
                    <Headphones size={12} /> {g.podcast.title}
                  </small>
                )}
              </div>
              <div className="community-group-card-actions">
                {g.isMember ? (
                  <Link
                    className="listener-secondary-action"
                    href={`/${locale}/groups/${g.id}`}
                  >
                    {fa ? "مشاهده" : "Open"}
                  </Link>
                ) : (
                  <button
                    className="listener-action"
                    disabled={busy || g.visibility === "PRIVATE"}
                    onClick={() => void join(g.id)}
                  >
                    {fa ? "عضویت" : "Join"}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
        {!items.length && (
          <p className="listener-muted">
            {fa
              ? "هنوز گروه عمومی‌ای ایجاد نشده است."
              : "No public groups yet."}
          </p>
        )}
      </section>
    </main>
  );
}
function GroupCard({ group, locale }: { group: Group; locale: "fa" | "en" }) {
  const fa = locale === "fa";
  return (
    <article className="social-post-card community-group-card">
      <div className="community-group-card-icon">
        <Users size={22} />
      </div>
      <div className="community-group-card-copy">
        <h3>
          <Link href={`/${locale}/groups/${group.id}`}>{group.name}</Link>
        </h3>
        <p>{group.description}</p>
        <small>
          {group.myRole} · {group._count?.members ?? 0} {fa ? "عضو" : "members"}
        </small>
      </div>
      <Link
        className="listener-secondary-action"
        href={`/${locale}/groups/${group.id}`}
      >
        {fa ? "ورود" : "Open"}
      </Link>
    </article>
  );
}
