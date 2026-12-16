"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { authenticatedRequest, requestEmailVerification } from "@/lib/auth-api";
import { useAuthStore } from "@/lib/auth-store";
import { Dialog } from "@castaminofen/ui";
import { ConfirmDialog } from "@/components/confirm-dialog";

type Locale = "fa" | "en";
type Organization = {
  organization: { id: string; name: string; slug: string };
  role: { key: string; name: string };
};
type Podcast = {
  id: string;
  title: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  visibility: string;
  totalEpisodes: number;
  _count: { episodes: number };
};
type Episode = {
  id: string;
  podcastId: string;
  title: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED" | "PROCESSING" | "FAILED";
  audioUrl: string | null;
  durationSeconds: number | null;
  podcast: { title: string; slug: string };
};
type Overview = {
  podcasts: number;
  publishedPodcasts: number;
  episodes: number;
  publishedEpisodes: number;
  draftEpisodes: number;
  listeningSeconds30d: number;
  playbackEvents30d: number;
  distinctListeners30d: number;
  topEpisodes: {
    id: string;
    title: string;
    podcastTitle: string;
    listenedSeconds: number;
  }[];
  metricsBasis: string;
};
type TeamInvitation = {
  id: string;
  email: string;
  role: { key: string; name: string };
  status: string;
  expiresAt: string;
};

export function CreatorStudio({ locale }: { locale: Locale }) {
  const fa = locale === "fa";
  const ready = useAuthStore((s) => s.initialized);
  const user = useAuthStore((s) => s.user);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [podcasts, setPodcasts] = useState<Podcast[]>([]);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [editTarget, setEditTarget] = useState<{
    kind: "podcast" | "episode";
    id: string;
  } | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Episode | null>(null);
  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [podcastTitle, setPodcastTitle] = useState("");
  const [podcastSlug, setPodcastSlug] = useState("");
  const [episodePodcastId, setEpisodePodcastId] = useState("");
  const [episodeTitle, setEpisodeTitle] = useState("");
  const [episodeSlug, setEpisodeSlug] = useState("");
  const [episodeAudioUrl, setEpisodeAudioUrl] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"ADMIN" | "EDITOR" | "ANALYST">(
    "EDITOR",
  );
  const [invitations, setInvitations] = useState<TeamInvitation[]>([]);
  const activeOrganization = useMemo(
    () => organizations.find((x) => x.organization.id === organizationId),
    [organizations, organizationId],
  );
  const canManage = ["OWNER", "ADMIN", "EDITOR"].includes(
    activeOrganization?.role.key ?? "",
  );

  const loadOrganizations = useCallback(async () => {
    const result = await authenticatedRequest<Organization[]>("/organizations");
    setOrganizations(result);
    setOrganizationId((current) => current || result[0]?.organization.id || "");
  }, []);
  const loadInvitations = useCallback(async (id: string) => {
    try {
      const result = await authenticatedRequest<TeamInvitation[]>(
        `/organizations/${id}/invitations`,
      );
      setInvitations(result);
    } catch {
      setInvitations([]);
    }
  }, []);

  const loadStudio = useCallback(
    async (id: string) => {
      if (!id) return;
      setError("");
      try {
        const [podcastRows, episodeRows, stats] = await Promise.all([
          authenticatedRequest<Podcast[]>(
            `/organizations/${id}/studio/podcasts`,
          ),
          authenticatedRequest<Episode[]>(
            `/organizations/${id}/studio/episodes`,
          ),
          authenticatedRequest<Overview>(
            `/organizations/${id}/studio/overview`,
          ).catch(() => null),
        ]);
        setPodcasts(podcastRows);
        setEpisodes(episodeRows);
        setOverview(stats);
        if (!episodePodcastId && podcastRows[0])
          setEpisodePodcastId(podcastRows[0].id);
      } catch (e) {
        setError(
          e instanceof Error
            ? e.message
            : fa
              ? "بارگذاری استودیو ناموفق بود."
              : "Unable to load Creator Studio.",
        );
      }
    },
    [episodePodcastId, fa],
  );

  useEffect(() => {
    if (!ready || !user) return;
    loadOrganizations().catch((e) =>
      setError(
        e instanceof Error ? e.message : "Unable to load organizations.",
      ),
    );
  }, [ready, user?.id, loadOrganizations]);

  useEffect(() => {
    if (organizationId) {
      void loadStudio(organizationId);
      void loadInvitations(organizationId);
    }
  }, [organizationId, loadStudio, loadInvitations]);

  async function createOrganization(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await authenticatedRequest("/organizations", {
        method: "POST",
        body: JSON.stringify({ name: orgName, slug: orgSlug }),
      });
      setOrgName("");
      setOrgSlug("");
      const result =
        await authenticatedRequest<Organization[]>("/organizations");
      setOrganizations(result);
      setOrganizationId(
        result[result.length - 1]?.organization.id ??
          result[0]?.organization.id ??
          "",
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to create creator workspace.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function createInvitation(event: FormEvent) {
    event.preventDefault();
    if (!organizationId) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await authenticatedRequest(
        `/organizations/${organizationId}/invitations`,
        {
          method: "POST",
          body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
        },
      );
      setInviteEmail("");
      setSuccess(fa ? "دعوت ایجاد شد." : "Invitation created.");
      await loadInvitations(organizationId);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : fa
            ? "خطا در ایجاد دعوت."
            : "Unable to create invitation.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function resendInvitation(invitationId: string) {
    if (!organizationId) return;
    setBusy(true);
    setError("");
    try {
      await authenticatedRequest(
        `/organizations/${organizationId}/invitations/${invitationId}/resend`,
        { method: "POST" },
      );
      setSuccess(fa ? "دعوت مجدداً ارسال شد." : "Invitation resent.");
      await loadInvitations(organizationId);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : fa
            ? "خطا در ارسال مجدد."
            : "Unable to resend.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function revokeInvitation(invitationId: string) {
    if (!organizationId) return;
    setBusy(true);
    setError("");
    try {
      await authenticatedRequest(
        `/organizations/${organizationId}/invitations/${invitationId}`,
        { method: "DELETE" },
      );
      setSuccess(fa ? "دعوت لغو شد." : "Invitation revoked.");
      await loadInvitations(organizationId);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : fa
            ? "خطا در لغو دعوت."
            : "Unable to revoke.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function createPodcast(event: FormEvent) {
    event.preventDefault();
    if (!organizationId) return;
    setBusy(true);
    setError("");
    try {
      await authenticatedRequest(`/organizations/${organizationId}/podcasts`, {
        method: "POST",
        body: JSON.stringify({
          title: podcastTitle,
          slug: podcastSlug,
          language: locale,
        }),
      });
      setPodcastTitle("");
      setPodcastSlug("");
      await loadStudio(organizationId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create podcast.");
    } finally {
      setBusy(false);
    }
  }

  function editPodcast(podcast: Podcast) {
    setSuccess("");
    setEditTarget({ kind: "podcast", id: podcast.id });
    setEditTitle(podcast.title);
    setError("");
  }

  async function changePodcastStatus(podcast: Podcast) {
    setBusy(true);
    setError("");
    try {
      const status = podcast.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
      await authenticatedRequest(
        `/organizations/${organizationId}/podcasts/${podcast.id}`,
        { method: "PATCH", body: JSON.stringify({ status }) },
      );
      await loadStudio(organizationId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update podcast.");
    } finally {
      setBusy(false);
    }
  }

  async function createEpisode(event: FormEvent) {
    event.preventDefault();
    if (!organizationId || !episodePodcastId) return;
    setBusy(true);
    setError("");
    try {
      await authenticatedRequest(
        `/organizations/${organizationId}/podcasts/${episodePodcastId}/episodes`,
        {
          method: "POST",
          body: JSON.stringify({
            title: episodeTitle,
            slug: episodeSlug,
            audioUrl: episodeAudioUrl || undefined,
            status: "DRAFT",
          }),
        },
      );
      setEpisodeTitle("");
      setEpisodeSlug("");
      setEpisodeAudioUrl("");
      await loadStudio(organizationId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create episode.");
    } finally {
      setBusy(false);
    }
  }

  function editEpisode(episode: Episode) {
    setSuccess("");
    setEditTarget({ kind: "episode", id: episode.id });
    setEditTitle(episode.title);
    setError("");
  }

  async function saveEditedTitle(event: FormEvent) {
    event.preventDefault();
    const title = editTitle.trim();
    if (!editTarget || !title) return;
    setBusy(true);
    setError("");
    try {
      const path =
        editTarget.kind === "podcast"
          ? `/organizations/${organizationId}/podcasts/${editTarget.id}`
          : `/organizations/${organizationId}/studio/episodes/${editTarget.id}`;
      await authenticatedRequest(path, {
        method: "PATCH",
        body: JSON.stringify({ title }),
      });
      setEditTarget(null);
      setSuccess(
        fa ? "عنوان با موفقیت به‌روزرسانی شد." : "Title updated successfully.",
      );
      await loadStudio(organizationId);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : fa
            ? "ذخیره تغییرات ناموفق بود."
            : "Unable to save changes.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function publishEpisode(episode: Episode) {
    setBusy(true);
    setError("");
    try {
      await authenticatedRequest(
        `/organizations/${organizationId}/studio/episodes/${episode.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: episode.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
          }),
        },
      );
      await loadStudio(organizationId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update episode.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteEpisode() {
    if (!deleteTarget) return;
    setBusy(true);
    setError("");
    try {
      await authenticatedRequest(
        `/organizations/${organizationId}/studio/episodes/${deleteTarget.id}`,
        { method: "DELETE" },
      );
      setDeleteTarget(null);
      setSuccess(fa ? "اپیزود حذف شد." : "Episode deleted successfully.");
      await loadStudio(organizationId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to delete episode.");
    } finally {
      setBusy(false);
    }
  }

  if (!ready)
    return (
      <main className="listener-page">
        <p>{fa ? "در حال بارگذاری…" : "Loading…"}</p>
      </main>
    );
  if (!user)
    return (
      <main className="listener-page">
        <h1>{fa ? "استودیو سازندگان" : "Creator Studio"}</h1>
        <p>
          {fa
            ? "برای ورود به استودیو ابتدا وارد حساب شوید."
            : "Sign in to access Creator Studio."}
        </p>
        <Link className="listener-action" href={`/${locale}/login`}>
          {fa ? "ورود" : "Sign in"}
        </Link>
      </main>
    );

  return (
    <main className="listener-page creator-studio">
      <header className="listener-header">
        <div>
          <span className="listener-eyebrow">
            {fa ? "فضای حرفه‌ای سازندگان" : "CREATOR WORKSPACE"}
          </span>
          <h1>{fa ? "استودیو سازندگان" : "Creator Studio"}</h1>
          <p>
            {fa
              ? "مدیریت محتوا و بررسی عملکرد واقعی پادکست‌ها"
              : "Manage your content and review actual podcast performance."}
          </p>
        </div>
        <Link className="listener-action" href={`/${locale}/explore`}>
          {fa ? "مشاهده کاتالوگ" : "View catalog"}
        </Link>
      </header>
      {error && (
        <p className="listener-error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="profile-save-success" role="status">
          {success}
        </p>
      )}
      {!organizations.length ? (
        <section className="studio-panel">
          <h2>
            {fa ? "ساخت فضای کاری سازنده" : "Create your creator workspace"}
          </h2>
          <p>
            {fa
              ? "برای مدیریت پادکست‌ها ابتدا یک سازمان سازنده ایجاد کنید."
              : "Create an organization to own and manage your podcasts."}
          </p>
          <form className="studio-form" onSubmit={createOrganization}>
            <label>
              {fa ? "نام فضای کاری" : "Workspace name"}
              <input
                required
                minLength={2}
                maxLength={100}
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
              />
            </label>
            <label>
              {fa ? "شناسهٔ انگلیسی" : "URL slug"}
              <input
                required
                pattern="[a-z0-9](?:[a-z0-9-]{1,78}[a-z0-9])"
                value={orgSlug}
                onChange={(e) => setOrgSlug(e.target.value.toLowerCase())}
              />
            </label>
            <button disabled={busy}>
              {fa ? "ایجاد فضای کاری" : "Create workspace"}
            </button>
          </form>
        </section>
      ) : (
        <>
          <div className="studio-toolbar">
            <label>
              {fa ? "فضای کاری" : "Workspace"}
              <select
                value={organizationId}
                onChange={(e) => setOrganizationId(e.target.value)}
              >
                {organizations.map((x) => (
                  <option key={x.organization.id} value={x.organization.id}>
                    {x.organization.name} · {x.role.key}
                  </option>
                ))}
              </select>
            </label>
            <span>{activeOrganization?.role.name}</span>
            {!user.emailVerifiedAt && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError("");
                  try {
                    await requestEmailVerification(locale);
                    setSuccess(
                      fa ? "ایمیل تأیید ارسال شد." : "Verification email sent.",
                    );
                  } catch (e) {
                    setError(
                      e instanceof Error
                        ? e.message
                        : fa
                          ? "ارسال ناموفق بود."
                          : "Unable to send verification email.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {fa ? "ارسال دوباره تأیید ایمیل" : "Resend verification email"}
              </button>
            )}
          </div>
          <section className="studio-stats">
            <div>
              <strong>{overview?.podcasts ?? podcasts.length}</strong>
              <span>{fa ? "پادکست‌ها" : "Podcasts"}</span>
            </div>
            <div>
              <strong>
                {overview?.publishedEpisodes ??
                  episodes.filter((x) => x.status === "PUBLISHED").length}
              </strong>
              <span>{fa ? "اپیزود منتشرشده" : "Published episodes"}</span>
            </div>
            <div>
              <strong>
                {overview?.draftEpisodes ??
                  episodes.filter((x) => x.status === "DRAFT").length}
              </strong>
              <span>{fa ? "پیش‌نویس‌ها" : "Drafts"}</span>
            </div>
            <div>
              <strong>
                {Math.round((overview?.listeningSeconds30d ?? 0) / 3600)}h
              </strong>
              <span>
                {fa
                  ? "زمان شنیدن ثبت‌شده · ۳۰ روز"
                  : "Recorded listening · 30d"}
              </span>
            </div>
          </section>
          {["OWNER", "ADMIN"].includes(activeOrganization?.role.key ?? "") && (
            <section className="studio-panel">
              <div className="studio-section-head">
                <div>
                  <span className="listener-eyebrow">TEAM MANAGEMENT</span>
                  <h2>{fa ? "دعوت اعضای تیم" : "Team invitations"}</h2>
                </div>
              </div>
              <form className="studio-form" onSubmit={createInvitation}>
                <label>
                  {fa ? "نشانی ایمیل" : "Email address"}
                  <input
                    type="email"
                    required
                    maxLength={320}
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                  />
                </label>
                <label>
                  {fa ? "نقش" : "Role"}
                  <select
                    value={inviteRole}
                    onChange={(e) =>
                      setInviteRole(
                        e.target.value as "ADMIN" | "EDITOR" | "ANALYST",
                      )
                    }
                  >
                    {activeOrganization?.role.key === "OWNER" && (
                      <option value="ADMIN">
                        {fa ? "مدیر" : "Administrator"}
                      </option>
                    )}
                    <option value="EDITOR">{fa ? "ویراستار" : "Editor"}</option>
                    <option value="ANALYST">
                      {fa ? "تحلیل‌گر" : "Analyst"}
                    </option>
                  </select>
                </label>
                <button disabled={busy}>
                  {fa ? "ارسال دعوت" : "Send invitation"}
                </button>
              </form>
              <div className="studio-list">
                {invitations.map((invitation) => (
                  <article key={invitation.id} className="studio-row">
                    <div>
                      <strong>{invitation.email}</strong>
                      <small>
                        {invitation.role.name} · {invitation.status}
                      </small>
                    </div>
                    {invitation.status === "PENDING" && (
                      <div className="studio-row-actions">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void resendInvitation(invitation.id)}
                        >
                          {fa ? "ارسال مجدد" : "Resend"}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void revokeInvitation(invitation.id)}
                        >
                          {fa ? "لغو" : "Revoke"}
                        </button>
                      </div>
                    )}
                  </article>
                ))}
                {!invitations.length && (
                  <p className="listener-muted">
                    {fa ? "دعوت در انتظار وجود ندارد." : "No invitations yet."}
                  </p>
                )}
              </div>
            </section>
          )}
          <section className="studio-panel">
            <div className="studio-section-head">
              <div>
                <span className="listener-eyebrow">PODCAST MANAGEMENT</span>
                <h2>{fa ? "مدیریت پادکست‌ها" : "Your podcasts"}</h2>
              </div>
            </div>
            {canManage && (
              <form className="studio-form" onSubmit={createPodcast}>
                <label>
                  {fa ? "عنوان پادکست" : "Podcast title"}
                  <input
                    required
                    maxLength={180}
                    value={podcastTitle}
                    onChange={(e) => setPodcastTitle(e.target.value)}
                  />
                </label>
                <label>
                  {fa ? "شناسهٔ آدرس" : "Slug"}
                  <input
                    required
                    pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                    value={podcastSlug}
                    onChange={(e) =>
                      setPodcastSlug(e.target.value.toLowerCase())
                    }
                  />
                </label>
                <button disabled={busy}>
                  {fa ? "ساخت پادکست" : "Create podcast"}
                </button>
              </form>
            )}
            <div className="studio-list">
              {podcasts.map((podcast) => (
                <article key={podcast.id} className="studio-row">
                  <div>
                    <strong>{podcast.title}</strong>
                    <small>
                      {podcast.slug} · {podcast._count.episodes}{" "}
                      {fa ? "اپیزود" : "episodes"} · {podcast.status}
                    </small>
                    <Link href={`/${locale}/podcasts/${podcast.slug}`}>
                      {fa ? "مشاهده صفحه عمومی" : "Open public page"}
                    </Link>
                  </div>
                  {canManage && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void editPodcast(podcast)}
                      >
                        {fa ? "ویرایش" : "Edit"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void changePodcastStatus(podcast)}
                      >
                        {podcast.status === "PUBLISHED"
                          ? fa
                            ? "پیش‌نویس‌کردن"
                            : "Unpublish"
                          : fa
                            ? "انتشار پادکست"
                            : "Publish podcast"}
                      </button>
                    </>
                  )}
                </article>
              ))}
            </div>
            {!podcasts.length && (
              <p className="listener-muted">
                {fa
                  ? "هنوز پادکستی در این فضا ساخته نشده است."
                  : "No podcasts in this workspace yet."}
              </p>
            )}
          </section>
          <section className="studio-panel">
            <div className="studio-section-head">
              <div>
                <span className="listener-eyebrow">EPISODE MANAGEMENT</span>
                <h2>{fa ? "مدیریت اپیزودها" : "Episodes"}</h2>
              </div>
            </div>
            {canManage && (
              <form
                className="studio-form studio-form-wide"
                onSubmit={createEpisode}
              >
                <label>
                  {fa ? "پادکست" : "Podcast"}
                  <select
                    required
                    value={episodePodcastId}
                    onChange={(e) => setEpisodePodcastId(e.target.value)}
                  >
                    {podcasts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {fa ? "عنوان اپیزود" : "Episode title"}
                  <input
                    required
                    maxLength={300}
                    value={episodeTitle}
                    onChange={(e) => setEpisodeTitle(e.target.value)}
                  />
                </label>
                <label>
                  {fa ? "شناسهٔ آدرس" : "Slug"}
                  <input
                    required
                    pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                    value={episodeSlug}
                    onChange={(e) =>
                      setEpisodeSlug(e.target.value.toLowerCase())
                    }
                  />
                </label>
                <label>
                  {fa ? "آدرس فایل صوتی (اختیاری)" : "Audio URL (optional)"}
                  <input
                    type="url"
                    value={episodeAudioUrl}
                    onChange={(e) => setEpisodeAudioUrl(e.target.value)}
                    placeholder="https://…"
                  />
                </label>
                <button disabled={busy || !podcasts.length}>
                  {fa ? "ذخیره پیش‌نویس" : "Save draft"}
                </button>
              </form>
            )}
            <div className="studio-list">
              {episodes.map((episode) => (
                <article key={episode.id} className="studio-row">
                  <div>
                    <strong>{episode.title}</strong>
                    <small>
                      {episode.podcast.title} · {episode.status}
                      {episode.audioUrl ? " · audio linked" : " · no audio"}
                    </small>
                  </div>
                  {canManage && (
                    <div className="studio-row-actions">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void editEpisode(episode)}
                      >
                        {fa ? "ویرایش" : "Edit"}
                      </button>
                      <button
                        type="button"
                        disabled={busy || !episode.audioUrl}
                        onClick={() => void publishEpisode(episode)}
                      >
                        {episode.status === "PUBLISHED"
                          ? fa
                            ? "لغو انتشار"
                            : "Unpublish"
                          : fa
                            ? "انتشار"
                            : "Publish"}
                      </button>
                      <button
                        className="studio-danger"
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setSuccess("");
                          setDeleteTarget(episode);
                        }}
                      >
                        {fa ? "حذف" : "Delete"}
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
            {!episodes.length && (
              <p className="listener-muted">
                {fa
                  ? "هنوز اپیزودی ثبت نشده است."
                  : "No episodes have been created yet."}
              </p>
            )}
          </section>
          <section className="studio-panel">
            <div className="studio-section-head">
              <div>
                <span className="listener-eyebrow">AUDIENCE & ANALYTICS</span>
                <h2>{fa ? "آمار مخاطبان" : "Audience insights"}</h2>
              </div>
            </div>
            <p className="listener-muted">
              {fa
                ? "آمار زیر از رویدادهای ثبت‌شدهٔ شنیدن در ۳۰ روز اخیر محاسبه شده‌اند؛ هر رویداد نقطهٔ ثبت پیشرفت پخش است و معادل شنوندهٔ یکتا یا دانلود نیست."
                : "Metrics below are calculated from persisted listening checkpoints in the last 30 days. A checkpoint is not a unique listener or a download."}
            </p>
            <div className="studio-stats compact">
              <div>
                <strong>{overview?.distinctListeners30d ?? 0}</strong>
                <span>
                  {fa ? "حساب شنوندهٔ متمایز" : "Distinct listener accounts"}
                </span>
              </div>
              <div>
                <strong>{overview?.playbackEvents30d ?? 0}</strong>
                <span>{fa ? "رویدادهای پخش" : "Playback checkpoints"}</span>
              </div>
            </div>
            <div className="studio-list">
              {overview?.topEpisodes.map((x) => (
                <article className="studio-row" key={x.id}>
                  <div>
                    <strong>{x.title}</strong>
                    <small>{x.podcastTitle}</small>
                  </div>
                  <span>{Math.round(x.listenedSeconds / 60)} min</span>
                </article>
              ))}
            </div>
            {!overview?.topEpisodes.length && (
              <p className="listener-muted">
                {fa
                  ? "با ثبت داده‌های واقعی شنیدن، رتبه‌بندی اپیزودها اینجا ظاهر می‌شود."
                  : "Episode rankings will appear when real listening data is available."}
              </p>
            )}
          </section>
          <section className="studio-panel studio-notice">
            <h2>
              {fa ? "آپلود و زمان‌بندی انتشار" : "Upload & publishing workflow"}
            </h2>
            <p>
              {fa
                ? "مدیریت محتوا و انتشار مستقیم فعال است. آپلود فایل در MinIO، پردازش رسانه، تقویم زمان‌بندی و انتشار خودکار هنوز به زیرساخت پردازش رسانه نیاز دارند و در این نسخه به‌عنوان قابلیت تکمیل‌نشده نمایش داده می‌شوند."
                : "Content management and immediate publishing are active. Direct MinIO uploads, media processing, a scheduling calendar, and automatic scheduled publishing still require the media-processing pipeline and are explicitly not represented as complete."}
            </p>
          </section>
        </>
      )}
      <section className="studio-panel studio-profile-panel">
        <div className="studio-section-head">
          <div>
            <span className="listener-eyebrow">CREATOR IDENTITY</span>
            <h2>{fa ? "هویت سازنده" : "Creator identity"}</h2>
          </div>
        </div>
        <p className="listener-muted">
          {fa
            ? "پروفایل سازنده از همان هویت عمومی حساب شما استفاده می‌کند. نام نمایشی، شناسه، درباره من و تصویرها را از تب حساب در داشبورد ویرایش کنید. پس از ساخت نخستین پادکست، همین هویت در صفحه سازنده و پادکست‌ها استفاده می‌شود."
            : "Your creator identity reuses your main public account profile. Edit your display name, handle, bio and images in Dashboard → Account. Once you create your first podcast, this same identity is used throughout your creator presence."}
        </p>
        <Link
          className="listener-action"
          href={`/${locale}/dashboard?tab=account`}
        >
          {fa ? "ویرایش هویت در حساب" : "Edit account identity"}
        </Link>
      </section>
      <Dialog
        open={!!editTarget}
        title={
          editTarget?.kind === "podcast"
            ? fa
              ? "ویرایش عنوان پادکست"
              : "Edit podcast title"
            : fa
              ? "ویرایش عنوان اپیزود"
              : "Edit episode title"
        }
        description={
          fa ? "عنوان جدید را وارد کنید." : "Enter the updated title."
        }
        onClose={() => {
          if (!busy) setEditTarget(null);
        }}
      >
        <form className="studio-form" onSubmit={saveEditedTitle}>
          <label>
            {fa ? "عنوان" : "Title"}
            <input
              autoFocus
              required
              minLength={1}
              maxLength={editTarget?.kind === "podcast" ? 180 : 300}
              value={editTitle}
              onChange={(event) => setEditTitle(event.target.value)}
            />
          </label>
          <div className="profile-editor-actions">
            <button
              type="button"
              className="ui-button ui-button--secondary ui-button--md"
              disabled={busy}
              onClick={() => setEditTarget(null)}
            >
              {fa ? "انصراف" : "Cancel"}
            </button>
            <button
              type="submit"
              className="ui-button ui-button--primary ui-button--md"
              disabled={busy || !editTitle.trim()}
            >
              {busy ? "…" : fa ? "ذخیره" : "Save"}
            </button>
          </div>
        </form>
      </Dialog>
      <ConfirmDialog
        open={!!deleteTarget}
        title={fa ? "حذف اپیزود" : "Delete episode"}
        description={
          fa
            ? `آیا از حذف دائمی «${deleteTarget?.title ?? ""}» مطمئن هستید؟`
            : `Permanently delete “${deleteTarget?.title ?? ""}”?`
        }
        confirmLabel={fa ? "حذف دائمی" : "Delete permanently"}
        cancelLabel={fa ? "انصراف" : "Cancel"}
        busy={busy}
        onClose={() => {
          if (!busy) setDeleteTarget(null);
        }}
        onConfirm={() => void deleteEpisode()}
      />
    </main>
  );
}
