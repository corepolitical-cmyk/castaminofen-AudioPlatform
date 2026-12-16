"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Users,
  Send,
  ShieldAlert,
  Link2,
  Copy,
  Lock,
} from "lucide-react";
import { authenticatedRequest } from "@/lib/auth-api";
import { useAuthStore } from "@/lib/auth-store";
type Person = {
  id: string;
  profile?: { displayName: string; handle?: string | null } | null;
};
type GroupComment = {
  id: string;
  body: string;
  author: Person;
  replies?: GroupComment[];
};
type Post = {
  id: string;
  body: string;
  createdAt: string;
  author: Person;
  _count?: { comments: number };
  comments?: GroupComment[];
};
type Member = { userId: string; role: string; user: Person };
type Detail = {
  group: {
    id: string;
    name: string;
    description?: string | null;
    rules?: string | null;
    visibility: "PUBLIC" | "PRIVATE";
  };
  membership: { role: string } | null;
  membersCount: number;
  postsCount: number;
  posts: Post[];
};
export function GroupDetail({
  locale,
  groupId,
}: {
  locale: "fa" | "en";
  groupId: string;
}) {
  const fa = locale === "fa";
  const user = useAuthStore((s) => s.user);
  const [data, setData] = useState<Detail | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [invite, setInvite] = useState("");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>(
    {},
  );
  const [members, setMembers] = useState<Member[]>([]);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editRules, setEditRules] = useState("");
  const [editVisibility, setEditVisibility] = useState<"PUBLIC" | "PRIVATE">(
    "PUBLIC",
  );
  const refresh = async () => {
    const d = await authenticatedRequest<Detail>(`/groups/${groupId}`);
    setData(d);
    setEditName(d.group.name);
    setEditDescription(d.group.description ?? "");
    setEditRules(d.group.rules ?? "");
    setEditVisibility(d.group.visibility);
    if (["OWNER", "ADMIN", "MODERATOR"].includes(d.membership?.role ?? ""))
      setMembers(
        await authenticatedRequest<Member[]>(`/groups/${groupId}/members`),
      );
    else setMembers([]);
  };
  useEffect(() => {
    if (user)
      void refresh().catch((e) =>
        setError(e instanceof Error ? e.message : "Unable to load group"),
      );
  }, [user?.id, groupId]);
  async function join() {
    setBusy(true);
    try {
      await authenticatedRequest(`/groups/${groupId}/join`, { method: "POST" });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to join group");
    } finally {
      setBusy(false);
    }
  }
  async function leave() {
    if (!window.confirm(fa ? "از گروه خارج می‌شوید؟" : "Leave this group?"))
      return;
    setBusy(true);
    try {
      await authenticatedRequest(`/groups/${groupId}/leave`, {
        method: "DELETE",
      });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to leave group");
    } finally {
      setBusy(false);
    }
  }
  async function post() {
    if (!draft.trim()) return;
    setBusy(true);
    try {
      await authenticatedRequest(`/groups/${groupId}/posts`, {
        method: "POST",
        body: JSON.stringify({ body: draft }),
      });
      setDraft("");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to publish post");
    } finally {
      setBusy(false);
    }
  }
  async function addComment(postId: string, parentId?: string) {
    const body = parentId
      ? commentDrafts[`${postId}:${parentId}`]
      : commentDrafts[postId];
    if (!body?.trim()) return;
    setBusy(true);
    try {
      await authenticatedRequest(`/groups/posts/${postId}/comments`, {
        method: "POST",
        body: JSON.stringify({ body, parentId }),
      });
      setCommentDrafts((old) => ({
        ...old,
        [parentId ? `${postId}:${parentId}` : postId]: "",
      }));
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to add comment");
    } finally {
      setBusy(false);
    }
  }
  async function saveGroupSettings() {
    setBusy(true);
    try {
      await authenticatedRequest(`/groups/${groupId}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editName,
          description: editDescription,
          rules: editRules,
          visibility: editVisibility,
        }),
      });
      setEditing(false);
      await refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to update group settings",
      );
    } finally {
      setBusy(false);
    }
  }
  async function changeRole(userId: string, role: string) {
    setBusy(true);
    try {
      await authenticatedRequest(`/groups/${groupId}/members/${userId}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update role");
    } finally {
      setBusy(false);
    }
  }
  async function removeMember(userId: string, ban = false) {
    if (
      !window.confirm(fa ? "این عضو از گروه حذف شود؟" : "Remove this member?")
    )
      return;
    setBusy(true);
    try {
      await authenticatedRequest(
        `/groups/${groupId}/members/${userId}${ban ? "/ban" : ""}`,
        { method: ban ? "POST" : "DELETE" },
      );
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to remove member");
    } finally {
      setBusy(false);
    }
  }
  async function createInvite() {
    setBusy(true);
    try {
      const x = await authenticatedRequest<{
        token: string;
        expiresAt: string | null;
      }>(`/groups/${groupId}/invitations`, {
        method: "POST",
        body: JSON.stringify({ expiresInDays: 7, maxUses: 20 }),
      });
      const url = `${window.location.origin}/${locale}/groups#invite=${x.token}`;
      setInvite(url);
      await navigator.clipboard.writeText(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create invitation");
    } finally {
      setBusy(false);
    }
  }
  async function reportContent(
    type: "GROUP_POST" | "GROUP_COMMENT",
    targetId: string,
  ) {
    const reason = window.prompt(
      fa
        ? "دلیل گزارش محتوا را وارد کنید"
        : "Reason for reporting this content",
    );
    if (!reason) return;
    try {
      await authenticatedRequest(
        `/groups/${groupId}/reports/${type}/${targetId}`,
        { method: "POST", body: JSON.stringify({ reason }) },
      );
      setError(fa ? "گزارش محتوا ثبت شد." : "Content report submitted.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to report content");
    }
  }
  async function hidePost(postId: string) {
    if (
      !window.confirm(
        fa ? "این پست برای اعضا مخفی شود؟" : "Hide this post from members?",
      )
    )
      return;
    try {
      await authenticatedRequest(
        `/groups/${groupId}/posts/${postId}/moderation`,
        { method: "PATCH", body: JSON.stringify({ hidden: true }) },
      );
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to moderate post");
    }
  }
  async function archive() {
    if (
      !window.confirm(
        fa
          ? "گروه بایگانی شود؟ این کار گروه را از فهرست عمومی خارج می‌کند."
          : "Archive this group? It will disappear from public discovery.",
      )
    )
      return;
    try {
      await authenticatedRequest(`/groups/${groupId}`, { method: "DELETE" });
      window.location.assign(`/${locale}/groups`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to archive group");
    }
  }
  async function report() {
    const reason = window.prompt(
      fa ? "دلیل گزارش گروه را وارد کنید" : "Reason for reporting this group",
    );
    if (!reason) return;
    try {
      await authenticatedRequest(
        `/groups/${groupId}/reports/GROUP/${groupId}`,
        { method: "POST", body: JSON.stringify({ reason }) },
      );
      setError(fa ? "گزارش ثبت شد." : "Report submitted.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to report group");
    }
  }
  if (!user)
    return (
      <main className="listener-page">
        <h1>
          {fa ? "برای مشاهده گروه وارد شوید" : "Sign in to view this group"}
        </h1>
        <Link className="listener-action" href={`/${locale}/login`}>
          {fa ? "ورود" : "Sign in"}
        </Link>
      </main>
    );
  if (!data)
    return (
      <main className="listener-page">
        <Link className="listener-back" href={`/${locale}/groups`}>
          <ArrowLeft size={16} />
          {fa ? "بازگشت به گروه‌ها" : "Back to groups"}
        </Link>
        {error || "…"}
      </main>
    );
  const role = data.membership?.role;
  const canManage = role === "OWNER" || role === "ADMIN";
  const canModerate = canManage || role === "MODERATOR";
  return (
    <main className="listener-page community-page">
      <Link className="listener-back" href={`/${locale}/groups`}>
        <ArrowLeft size={16} />
        {fa ? "همه گروه‌ها" : "All groups"}
      </Link>
      <header className="listener-header">
        <div>
          <span className="listener-eyebrow">
            {fa ? "انجمن شنوندگان" : "LISTENER GROUP"}
          </span>
          <h1>{data.group.name}</h1>
          <p>{data.group.description}</p>
          <small>
            <Users size={14} /> {data.membersCount} {fa ? "عضو" : "members"} ·{" "}
            {data.postsCount} {fa ? "بحث" : "discussions"} ·{" "}
            {data.group.visibility === "PRIVATE" ? <Lock size={13} /> : null}{" "}
            {data.group.visibility}
          </small>
        </div>
        <button
          className="social-report"
          onClick={() => void report()}
          title={fa ? "گزارش گروه" : "Report group"}
        >
          <ShieldAlert size={18} />
        </button>
      </header>
      {data.group.rules && (
        <section className="community-group-rules">
          <h2>{fa ? "قوانین گروه" : "Group rules"}</h2>
          <p>{data.group.rules}</p>
        </section>
      )}
      {error && (
        <p className="listener-error" role="status">
          {error}
        </p>
      )}
      {!data.membership ? (
        <>
          <section className="community-signin">
            <h2>{fa ? "برای مشارکت عضو گروه شوید" : "Join to participate"}</h2>
            <p>
              {data.group.visibility === "PRIVATE"
                ? fa
                  ? "این گروه خصوصی است و فقط با لینک دعوت می‌توان به آن پیوست."
                  : "This is a private group. You need an invitation link."
                : fa
                  ? "با عضویت می‌توانید پست بگذارید و در بحث‌ها شرکت کنید."
                  : "Join to publish posts and take part in discussions."}
            </p>
            {data.group.visibility === "PUBLIC" && (
              <button
                className="listener-action"
                disabled={busy}
                onClick={() => void join()}
              >
                {fa ? "عضویت در گروه" : "Join group"}
              </button>
            )}
          </section>
          {data.posts.length > 0 && (
            <section className="community-group-section">
              <h2>
                {fa ? "گفت‌وگوهای عمومی گروه" : "Public group discussions"}
              </h2>
              {data.posts.map((p) => (
                <article className="social-post-card" key={p.id}>
                  <strong>
                    {p.author.profile?.handle ? (
                      <Link
                        href={`/${locale}/profiles/${p.author.profile.handle}`}
                      >
                        {p.author.profile.displayName ??
                          (fa ? "شنونده" : "Listener")}
                      </Link>
                    ) : (
                      (p.author.profile?.displayName ??
                      (fa ? "شنونده" : "Listener"))
                    )}
                  </strong>
                  <p className="social-post-body">{p.body}</p>
                </article>
              ))}
            </section>
          )}
        </>
      ) : (
        <>
          <div className="community-group-toolbar">
            <span>
              {fa ? "نقش شما:" : "Your role:"} {role}
            </span>
            <button
              className="listener-secondary-action"
              disabled={busy || role === "OWNER"}
              onClick={() => void leave()}
            >
              {fa ? "خروج از گروه" : "Leave group"}
            </button>
            {role === "OWNER" && (
              <button
                className="listener-secondary-action"
                disabled={busy}
                onClick={() => void archive()}
              >
                {fa ? "بایگانی گروه" : "Archive group"}
              </button>
            )}
            {canManage && (
              <button
                className="listener-secondary-action"
                disabled={busy}
                onClick={() => void createInvite()}
              >
                <Link2 size={14} />
                {fa ? "ساخت لینک دعوت" : "Create invite link"}
              </button>
            )}
            {canManage && (
              <button
                className="listener-secondary-action"
                disabled={busy}
                onClick={() => setEditing((v) => !v)}
              >
                {fa ? "ویرایش تنظیمات گروه" : "Edit group settings"}
              </button>
            )}
          </div>
          {invite && (
            <p className="listener-success">
              <Copy size={14} />{" "}
              {fa ? "لینک دعوت کپی شد:" : "Invite link copied:"} {invite}
            </p>
          )}
          {editing && (
            <section className="community-create">
              <h2>{fa ? "تنظیمات گروه" : "Group settings"}</h2>
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={100}
              />
              <textarea
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                maxLength={1000}
                placeholder={fa ? "توضیح گروه" : "Group description"}
              />
              <textarea
                value={editRules}
                onChange={(e) => setEditRules(e.target.value)}
                maxLength={5000}
                placeholder={fa ? "قوانین گروه" : "Group rules"}
              />
              <select
                value={editVisibility}
                onChange={(e) =>
                  setEditVisibility(e.target.value as "PUBLIC" | "PRIVATE")
                }
              >
                <option value="PUBLIC">{fa ? "عمومی" : "Public"}</option>
                <option value="PRIVATE">{fa ? "خصوصی" : "Private"}</option>
              </select>
              <button
                className="listener-action"
                disabled={busy || !editName.trim()}
                onClick={() => void saveGroupSettings()}
              >
                {fa ? "ذخیره تنظیمات" : "Save settings"}
              </button>
            </section>
          )}
          {(role === "OWNER" || role === "ADMIN" || role === "MODERATOR") && (
            <section className="community-create">
              <h2>{fa ? "مدیریت اعضا" : "Manage members"}</h2>
              {members.map((m) => (
                <div className="group-member-row" key={m.userId}>
                  <span>
                    <strong>{m.user.profile?.displayName ?? m.userId}</strong>
                    <small>{m.role}</small>
                  </span>
                  {canModerate && m.role === "MEMBER" && (
                    <>
                      <button
                        className="listener-secondary-action"
                        disabled={busy}
                        onClick={() => void removeMember(m.userId, false)}
                      >
                        {fa ? "حذف" : "Remove"}
                      </button>
                      <button
                        className="listener-secondary-action"
                        disabled={busy}
                        onClick={() => void removeMember(m.userId, true)}
                      >
                        {fa ? "مسدود" : "Ban"}
                      </button>
                    </>
                  )}
                  {canManage && m.role !== "OWNER" && (
                    <>
                      <select
                        disabled={
                          busy || (role === "ADMIN" && m.role === "ADMIN")
                        }
                        value={m.role}
                        onChange={(e) =>
                          void changeRole(m.userId, e.target.value)
                        }
                      >
                        <option value="MEMBER">MEMBER</option>
                        <option value="MODERATOR">MODERATOR</option>
                        {role === "OWNER" && (
                          <option value="ADMIN">ADMIN</option>
                        )}
                      </select>
                    </>
                  )}
                </div>
              ))}
            </section>
          )}
          <section className="community-create">
            <h2>{fa ? "شروع یک بحث" : "Start a discussion"}</h2>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={4000}
              placeholder={
                fa
                  ? "موضوع یا دیدگاه خود را بنویسید…"
                  : "Write a thought or start a discussion…"
              }
            />
            <button
              className="listener-action"
              disabled={busy || !draft.trim()}
              onClick={() => void post()}
            >
              <Send size={15} />
              {fa ? "انتشار پست" : "Publish post"}
            </button>
          </section>
          <section className="community-group-section">
            <h2>{fa ? "گفت‌وگوهای گروه" : "Group discussions"}</h2>
            {data.posts.map((p) => (
              <article className="social-post-card" key={p.id}>
                <header className="social-post-author">
                  <strong>
                    {p.author.profile?.handle ? (
                      <Link
                        href={`/${locale}/profiles/${p.author.profile.handle}`}
                      >
                        {p.author.profile.displayName ??
                          (fa ? "شنونده" : "Listener")}
                      </Link>
                    ) : (
                      (p.author.profile?.displayName ??
                      (fa ? "شنونده" : "Listener"))
                    )}
                  </strong>
                  <small>{new Date(p.createdAt).toLocaleString(locale)}</small>
                  <button
                    className="social-report"
                    onClick={() => void reportContent("GROUP_POST", p.id)}
                    title={fa ? "گزارش پست" : "Report post"}
                  >
                    <ShieldAlert size={14} />
                  </button>
                  {canModerate && (
                    <button
                      className="social-report"
                      onClick={() => void hidePost(p.id)}
                      title={fa ? "مخفی‌سازی پست" : "Hide post"}
                    >
                      <Lock size={14} />
                    </button>
                  )}
                </header>
                <p className="social-post-body">{p.body}</p>
                <div className="group-comment-list">
                  {p.comments?.map((c) => (
                    <div className="group-comment" key={c.id}>
                      <strong>
                        {c.author.profile?.handle ? (
                          <Link
                            href={`/${locale}/profiles/${c.author.profile.handle}`}
                          >
                            {c.author.profile.displayName ??
                              (fa ? "شنونده" : "Listener")}
                          </Link>
                        ) : (
                          (c.author.profile?.displayName ??
                          (fa ? "شنونده" : "Listener"))
                        )}
                      </strong>
                      <p>{c.body}</p>
                      <button
                        className="social-report"
                        onClick={() =>
                          void reportContent("GROUP_COMMENT", c.id)
                        }
                        title={fa ? "گزارش دیدگاه" : "Report comment"}
                      >
                        <ShieldAlert size={12} />
                      </button>
                      {canModerate && (
                        <button
                          className="social-report"
                          onClick={() =>
                            void authenticatedRequest(
                              `/groups/${groupId}/comments/${c.id}/moderation`,
                              {
                                method: "PATCH",
                                body: JSON.stringify({ hidden: true }),
                              },
                            )
                              .then(refresh)
                              .catch((e) =>
                                setError(
                                  e instanceof Error
                                    ? e.message
                                    : "Unable to moderate comment",
                                ),
                              )
                          }
                          title={fa ? "مخفی‌سازی دیدگاه" : "Hide comment"}
                        >
                          <Lock size={12} />
                        </button>
                      )}
                      {c.replies?.map((reply) => (
                        <div
                          className="group-comment group-comment-reply"
                          key={reply.id}
                        >
                          <strong>
                            {reply.author.profile?.handle ? (
                              <Link
                                href={`/${locale}/profiles/${reply.author.profile.handle}`}
                              >
                                {reply.author.profile.displayName ??
                                  (fa ? "شنونده" : "Listener")}
                              </Link>
                            ) : (
                              (reply.author.profile?.displayName ??
                              (fa ? "شنونده" : "Listener"))
                            )}
                          </strong>
                          <p>{reply.body}</p>
                        </div>
                      ))}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void addComment(p.id, c.id);
                        }}
                      >
                        <input
                          value={commentDrafts[`${p.id}:${c.id}`] ?? ""}
                          maxLength={2000}
                          onChange={(e) =>
                            setCommentDrafts((old) => ({
                              ...old,
                              [`${p.id}:${c.id}`]: e.target.value,
                            }))
                          }
                          placeholder={
                            fa ? "پاسخ به دیدگاه…" : "Reply to comment…"
                          }
                        />
                        <button
                          disabled={
                            busy || !commentDrafts[`${p.id}:${c.id}`]?.trim()
                          }
                        >
                          <Send size={13} />
                        </button>
                      </form>
                    </div>
                  ))}
                </div>
                <form
                  className="group-comment-compose"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void addComment(p.id);
                  }}
                >
                  <input
                    value={commentDrafts[p.id] ?? ""}
                    maxLength={2000}
                    onChange={(e) =>
                      setCommentDrafts((old) => ({
                        ...old,
                        [p.id]: e.target.value,
                      }))
                    }
                    placeholder={fa ? "افزودن دیدگاه…" : "Add a comment…"}
                  />
                  <button disabled={busy || !commentDrafts[p.id]?.trim()}>
                    <Send size={14} />
                  </button>
                </form>
                <small>
                  {p._count?.comments ?? 0} {fa ? "پاسخ" : "replies"}
                </small>
              </article>
            ))}
            {!data.posts.length && (
              <p className="listener-muted">
                {fa ? "هنوز بحثی شروع نشده است." : "No discussions yet."}
              </p>
            )}
          </section>
        </>
      )}
    </main>
  );
}
