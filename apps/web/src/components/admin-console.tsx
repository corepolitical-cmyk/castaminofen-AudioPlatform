"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  BadgeCheck,
  ShieldAlert,
  Users,
} from "lucide-react";
import { authenticatedRequest } from "@/lib/auth-api";
import { useAuthStore } from "@/lib/auth-store";
import { ProfileEditor } from "@/components/profile-editor";
import { Pagination } from "@castaminofen/ui";

type Locale = "fa" | "en";
type Section =
  | "overview"
  | "users"
  | "podcasts"
  | "episodes"
  | "reports"
  | "audit"
  | "account"
  | "navigation";
type NavigationSettings = {
  guestMobile: string[];
  memberMobile: string[];
  memberDesktop: string[];
};
type ComponentSettings = {
  globalPlayer: boolean;
  notifications: boolean;
  footer: boolean;
  globalSearch: boolean;
};
type DiscoveryHeroSettings = {
  enabled: boolean;
  slideCount: number;
  intervalMs: number;
  selectedPodcastSlug: string;
};
const DEFAULT_DISCOVERY_HERO: DiscoveryHeroSettings = {
  enabled: true,
  slideCount: 5,
  intervalMs: 6000,
  selectedPodcastSlug: "",
};
const DEFAULT_NAVIGATION: NavigationSettings = {
  guestMobile: ["home", "explore", "search", "library"],
  memberMobile: ["home", "search", "community", "studio", "profile"],
  memberDesktop: [
    "home",
    "explore",
    "community",
    "groups",
    "messages",
    "library",
    "dashboard",
    "studio",
    "profile",
  ],
};
const DEFAULT_COMPONENTS: ComponentSettings = {
  globalPlayer: true,
  notifications: true,
  footer: true,
  globalSearch: true,
};
const COMPONENT_ITEMS: [keyof ComponentSettings, string, string][] = [
  ["globalPlayer", "پلیر سراسری", "Global player"],
  ["notifications", "اعلان‌ها", "Notifications"],
  ["footer", "پاورقی", "Footer"],
  ["globalSearch", "جست‌وجوی سراسری", "Global search"],
];
const NAV_ITEMS: [string, string, string][] = [
  ["home", "خانه", "Home"],
  ["explore", "کاوش", "Explore"],
  ["library", "کتابخانه", "Library"],
  ["profile", "پروفایل", "Profile"],
  ["community", "جامعه", "Community"],
  ["groups", "گروه‌ها", "Groups"],
  ["messages", "پیام‌ها", "Messages"],
  ["dashboard", "داشبورد", "Dashboard"],
  ["studio", "استودیو", "Studio"],
  ["search", "جستجو", "Search"],
];
type AdminIdentity = {
  id: string;
  email: string;
  profile: { displayName: string; handle: string | null } | null;
  roles: string[];
};
type Overview = {
  counts: {
    users: number;
    activeUsers: number;
    podcasts: number;
    publishedPodcasts: number;
    episodes: number;
    publishedEpisodes: number;
    pendingReports: number;
    organizations: number;
  };
  recentUsers: {
    id: string;
    email: string;
    status: string;
    createdAt: string;
    profile?: { displayName: string } | null;
  }[];
};
type UserRow = {
  id: string;
  email: string;
  status: string;
  createdAt: string;
  profile?: { displayName: string; handle: string | null } | null;
};
type PodcastRow = {
  id: string;
  title: string;
  slug: string;
  status: string;
  isFeatured: boolean;
  _count: { episodes: number };
};
type EpisodeRow = {
  id: string;
  title: string;
  status: string;
  podcast: { id: string; title: string };
};
type ReportRow = {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  details: string | null;
  status: string;
  createdAt: string;
  reporter: { email: string; profile?: { displayName: string } | null };
  conversationContext?: {
    participants: { id: string; displayName: string }[];
    messages: {
      id: string;
      senderId: string;
      body: string;
      createdAt: string;
    }[];
  };
};

export function AdminConsole({ locale }: { locale: Locale }) {
  const fa = locale === "fa";
  const ready = useAuthStore((state) => state.initialized);
  const user = useAuthStore((state) => state.user);
  const [identity, setIdentity] = useState<AdminIdentity | null>(null);
  const [identityLoading, setIdentityLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [section, setSection] = useState<Section>("overview");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [podcasts, setPodcasts] = useState<PodcastRow[]>([]);
  const [episodes, setEpisodes] = useState<EpisodeRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [audit, setAudit] = useState<Record<string, unknown>[]>([]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [pageInfo, setPageInfo] = useState({ page: 1, pageSize: 25, total: 0 });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [navigationSettings, setNavigationSettings] =
    useState<NavigationSettings>(DEFAULT_NAVIGATION);
  const [componentSettings, setComponentSettings] =
    useState<ComponentSettings>(DEFAULT_COMPONENTS);
  const [discoveryHeroSettings, setDiscoveryHeroSettings] =
    useState<DiscoveryHeroSettings>(DEFAULT_DISCOVERY_HERO);
  const [navigationSaving, setNavigationSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      setIdentity(null);
      setIdentityLoading(false);
      return;
    }
    let active = true;
    setIdentityLoading(true);
    setForbidden(false);
    authenticatedRequest<AdminIdentity>("/admin/me")
      .then((result) => {
        if (!active) return;
        setIdentity(result);
        const elevated = result.roles.some(
          (role) => role === "SUPER_ADMIN" || role === "PLATFORM_ADMIN",
        );
        setSection(elevated ? "overview" : "reports");
      })
      .catch((cause: unknown) => {
        if (!active) return;
        const status = (cause as { status?: number } | null)?.status;
        if (status === 403) setForbidden(true);
        else
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to verify administrator access",
          );
      })
      .finally(() => {
        if (active) setIdentityLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ready, user?.id]);

  const load = useCallback(async () => {
    setError("");
    try {
      if (section === "overview")
        setOverview(await authenticatedRequest<Overview>("/admin/overview"));
      if (section === "users") {
        const result = await authenticatedRequest<{
          items: UserRow[];
          page: number;
          pageSize: number;
          total: number;
        }>(`/admin/users?page=${page}&q=${encodeURIComponent(query)}`);
        setUsers(result.items);
        setPageInfo({
          page: result.page,
          pageSize: result.pageSize,
          total: result.total,
        });
      }
      if (section === "podcasts") {
        const result = await authenticatedRequest<{
          items: PodcastRow[];
          page: number;
          pageSize: number;
          total: number;
        }>(
          `/admin/podcasts?page=${page}${statusFilter ? `&status=${encodeURIComponent(statusFilter)}` : ""}`,
        );
        setPodcasts(result.items);
        setPageInfo({
          page: result.page,
          pageSize: result.pageSize,
          total: result.total,
        });
      }
      if (section === "episodes") {
        const result = await authenticatedRequest<{
          items: EpisodeRow[];
          page: number;
          pageSize: number;
          total: number;
        }>(
          `/admin/episodes?page=${page}${statusFilter ? `&status=${encodeURIComponent(statusFilter)}` : ""}`,
        );
        setEpisodes(result.items);
        setPageInfo({
          page: result.page,
          pageSize: result.pageSize,
          total: result.total,
        });
      }
      if (section === "reports") {
        const result = await authenticatedRequest<{
          items: ReportRow[];
          page: number;
          pageSize: number;
          total: number;
        }>(
          `/admin/reports?page=${page}${statusFilter ? `&status=${encodeURIComponent(statusFilter)}` : ""}`,
        );
        setReports(result.items);
        setPageInfo({
          page: result.page,
          pageSize: result.pageSize,
          total: result.total,
        });
      }
      if (section === "audit") {
        const result = await authenticatedRequest<{
          items: Record<string, unknown>[];
          page: number;
          pageSize: number;
          total: number;
        }>(`/admin/audit-logs?page=${page}`);
        setAudit(result.items);
        setPageInfo({
          page: result.page,
          pageSize: result.pageSize,
          total: result.total,
        });
      }
      if (section === "navigation") {
        const settings =
          await authenticatedRequest<{ key: string; value: unknown }[]>(
            "/admin/settings",
          );
        const saved = settings.find(
          (item) => item.key === "ui.navigation",
        )?.value;
        const savedComponents = settings.find(
          (item) => item.key === "ui.components",
        )?.value;
        const savedHero = settings.find(
          (item) => item.key === "ui.discoveryHero",
        )?.value;
        if (saved && typeof saved === "object" && !Array.isArray(saved)) {
          const value = saved as Partial<NavigationSettings>;
          setNavigationSettings({
            guestMobile: Array.isArray(value.guestMobile)
              ? value.guestMobile
              : DEFAULT_NAVIGATION.guestMobile,
            memberMobile: Array.isArray(value.memberMobile)
              ? value.memberMobile
              : DEFAULT_NAVIGATION.memberMobile,
            memberDesktop: Array.isArray(value.memberDesktop)
              ? value.memberDesktop
              : DEFAULT_NAVIGATION.memberDesktop,
          });
        } else setNavigationSettings(DEFAULT_NAVIGATION);
        if (
          savedComponents &&
          typeof savedComponents === "object" &&
          !Array.isArray(savedComponents)
        )
          setComponentSettings({
            ...DEFAULT_COMPONENTS,
            ...(savedComponents as Partial<ComponentSettings>),
          });
        else setComponentSettings(DEFAULT_COMPONENTS);
        if (
          savedHero &&
          typeof savedHero === "object" &&
          !Array.isArray(savedHero)
        )
          setDiscoveryHeroSettings({
            ...DEFAULT_DISCOVERY_HERO,
            ...(savedHero as Partial<DiscoveryHeroSettings>),
          });
        else setDiscoveryHeroSettings(DEFAULT_DISCOVERY_HERO);
      }
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : fa
            ? "خطا در دریافت اطلاعات"
            : "Unable to load administration data",
      );
    }
  }, [section, query, page, statusFilter, fa]);

  useEffect(() => {
    if (identity) void load();
  }, [identity?.id, identity?.roles.join(","), load]);

  async function action(key: string, operation: () => Promise<unknown>) {
    setBusy(key);
    setError("");
    try {
      await operation();
      await load();
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : fa
            ? "عملیات ناموفق بود"
            : "The action failed",
      );
    } finally {
      setBusy("");
    }
  }

  function toggleNavigationItem(group: keyof NavigationSettings, id: string) {
    setNavigationSettings((current) => {
      const list = current[group];
      return {
        ...current,
        [group]: list.includes(id)
          ? list.filter((item) => item !== id)
          : [...list, id],
      };
    });
  }

  async function saveNavigationSettings() {
    setNavigationSaving(true);
    setError("");
    setNotice("");
    try {
      await authenticatedRequest("/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({
          key: "ui.navigation",
          value: navigationSettings,
        }),
      });
      await authenticatedRequest("/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({
          key: "ui.components",
          value: componentSettings,
        }),
      });
      await authenticatedRequest("/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({
          key: "ui.discoveryHero",
          value: discoveryHeroSettings,
        }),
      });
      setNotice(
        fa
          ? "تنظیمات منو ذخیره شد. برای اعمال در همه صفحات، برنامه را یک‌بار تازه‌سازی کنید."
          : "Navigation settings saved. Refresh the app to apply the new menus.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : fa
            ? "ذخیره تنظیمات ناموفق بود."
            : "Could not save navigation settings.",
      );
    } finally {
      setNavigationSaving(false);
    }
  }

  const elevated =
    identity?.roles.some(
      (role) => role === "SUPER_ADMIN" || role === "PLATFORM_ADMIN",
    ) ?? false;
  const navigation = useMemo(() => {
    const all: [Section, string, string][] = [
      ["overview", "نمای کلی", "Overview"],
      ["users", "کاربران", "Users"],
      ["podcasts", "پادکست‌ها", "Podcasts"],
      ["episodes", "قسمت‌ها", "Episodes"],
      ["reports", "گزارش‌ها", "Reports"],
      ["audit", "رویدادها", "Audit log"],
      ["navigation", "تنظیمات منو", "Navigation settings"],
      ["account", "حساب مدیر", "Admin profile"],
    ];
    return all.filter(
      ([key]) =>
        (elevated ||
          !["overview", "users", "audit", "navigation"].includes(key)) &&
        (key !== "navigation" || identity?.roles.includes("SUPER_ADMIN")),
    );
  }, [elevated, identity?.roles]);

  if (!ready || identityLoading)
    return (
      <main className="admin-page">
        <div className="admin-loading">
          <span />
          {fa
            ? "در حال بررسی دسترسی امن…"
            : "Verifying secure administrator access…"}
        </div>
      </main>
    );
  if (!user)
    return (
      <main className="admin-page">
        <h1>{fa ? "پنل مدیریت" : "Admin console"}</h1>
        <p>
          {fa
            ? "برای ورود به پنل مدیریت ابتدا وارد شوید."
            : "Sign in to continue."}
        </p>
        <Link className="listener-action" href={`/${locale}/login`}>
          {fa ? "ورود" : "Sign in"}
        </Link>
      </main>
    );
  if (forbidden)
    return (
      <main className="admin-page" dir={fa ? "rtl" : "ltr"}>
        <section className="admin-access-denied">
          <span>
            <ShieldAlert size={28} />
          </span>
          <h1>
            {fa ? "دسترسی مدیریتی ندارید" : "Administrator access required"}
          </h1>
          <p>
            {fa
              ? "این حساب هیچ نقش مدیریتی سراسری فعالی ندارد. برای دسترسی باید نقش مناسب توسط مدیر مجاز اختصاص داده شود."
              : "This account does not have an active global administrator role. An authorized platform owner must grant the appropriate role."}
          </p>
          <Link className="listener-action" href={`/${locale}/dashboard`}>
            {fa ? "بازگشت به داشبورد" : "Return to dashboard"}
          </Link>
        </section>
      </main>
    );

  return (
    <main className="admin-page" dir={fa ? "rtl" : "ltr"}>
      <header className="admin-header">
        <div>
          <span className="admin-kicker">CASTAMINOFEN / CONTROL CENTER</span>
          <h1>{fa ? "مرکز مدیریت پلتفرم" : "Platform control center"}</h1>
          <p>
            {fa
              ? "نظارت بر کاربران، محتوا، جامعه و سلامت پلتفرم."
              : "Oversee members, content, community safety and platform operations."}
          </p>
          <div className="admin-identity-line">
            <BadgeCheck size={15} />
            <strong>{identity?.profile?.displayName || identity?.email}</strong>
            <span>{identity?.roles.join(" · ")}</span>
          </div>
        </div>
        <Link href={`/${locale}/dashboard`}>
          {fa ? "بازگشت به داشبورد" : "Back to dashboard"}{" "}
          <ArrowUpRight size={14} />
        </Link>
      </header>
      <nav
        className="admin-nav"
        aria-label={fa ? "بخش‌های مدیریت" : "Administration sections"}
      >
        {navigation.map(([key, faLabel, enLabel]) => (
          <button
            type="button"
            key={key}
            className={section === key ? "active" : ""}
            aria-current={section === key ? "page" : undefined}
            onClick={() => {
              setSection(key);
              setPage(1);
              setStatusFilter("");
            }}
          >
            {fa ? faLabel : enLabel}
          </button>
        ))}
      </nav>
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="admin-success" role="status">
          {notice}
        </p>
      )}

      {section === "overview" && (
        <>
          {overview && (
            <div className="admin-stats">
              {(
                [
                  [overview.counts.users, fa ? "کاربران" : "Users"],
                  [
                    overview.counts.activeUsers,
                    fa ? "کاربران فعال" : "Active users",
                  ],
                  [overview.counts.podcasts, fa ? "پادکست‌ها" : "Podcasts"],
                  [
                    overview.counts.publishedEpisodes,
                    fa ? "قسمت‌های منتشرشده" : "Published episodes",
                  ],
                  [
                    overview.counts.pendingReports,
                    fa ? "گزارش‌های باز" : "Open reports",
                  ],
                  [
                    overview.counts.organizations,
                    fa ? "تیم‌های سازنده" : "Creator teams",
                  ],
                ] as [number, string][]
              ).map(([number, label]) => (
                <article key={label}>
                  <strong>
                    {number.toLocaleString(fa ? "fa-IR" : "en-US")}
                  </strong>
                  <span>{label}</span>
                </article>
              ))}
            </div>
          )}
          <section className="admin-panel">
            <div className="admin-panel-title">
              <div>
                <span className="admin-kicker">PLATFORM ACTIVITY</span>
                <h2>{fa ? "کاربران تازه‌وارد" : "Recently joined users"}</h2>
              </div>
              <Users size={19} />
            </div>
            {overview?.recentUsers.length ? (
              overview.recentUsers.map((item) => (
                <div className="admin-row" key={item.id}>
                  <span>
                    <b>{item.profile?.displayName || item.email}</b>
                    <small>{item.email}</small>
                  </span>
                  <span className={`admin-status ${item.status.toLowerCase()}`}>
                    {item.status}
                  </span>
                </div>
              ))
            ) : (
              <p className="admin-empty">
                {fa
                  ? "هنوز کاربری ثبت‌نام نکرده است."
                  : "No recent registrations yet."}
              </p>
            )}
          </section>
        </>
      )}

      {section === "users" && (
        <section className="admin-panel">
          <h2>{fa ? "مدیریت کاربران" : "User management"}</h2>
          <input
            className="admin-search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && page > 1) setPage(1);
            }}
            placeholder={
              fa ? "جست‌وجو با ایمیل یا نام" : "Search by email or name"
            }
          />
          <div className="admin-list">
            {users.map((item) => (
              <div className="admin-row" key={item.id}>
                <span>
                  <b>{item.profile?.displayName || item.email}</b>
                  <small>
                    {item.email} · {item.status}
                  </small>
                </span>
                <button
                  type="button"
                  disabled={!!busy || item.id === user.id}
                  onClick={() =>
                    void action(item.id, () =>
                      authenticatedRequest(
                        "/admin/users/" + item.id + "/status",
                        {
                          method: "PATCH",
                          body: JSON.stringify({
                            status:
                              item.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                            reason: "Admin console action",
                          }),
                        },
                      ),
                    )
                  }
                >
                  {item.status === "ACTIVE"
                    ? fa
                      ? "تعلیق حساب"
                      : "Suspend"
                    : fa
                      ? "فعال‌سازی"
                      : "Reactivate"}
                </button>
              </div>
            ))}
          </div>
          {!users.length && (
            <p className="admin-empty">
              {fa
                ? "کاربری با این مشخصات پیدا نشد."
                : "No users match this search."}
            </p>
          )}
          <Pagination
            page={pageInfo.page}
            pageSize={pageInfo.pageSize}
            total={pageInfo.total}
            onPage={setPage}
            labelPrev={fa ? "قبلی" : "Previous"}
            labelNext={fa ? "بعدی" : "Next"}
          />
        </section>
      )}

      {section === "podcasts" && (
        <section className="admin-panel">
          <h2>{fa ? "بررسی و مدیریت پادکست‌ها" : "Podcast moderation"}</h2>
          <label className="admin-filter-label">
            {fa ? "وضعیت" : "Status"}
            <select
              className="admin-search"
              value={statusFilter}
              onChange={(event) => {
                setPage(1);
                setStatusFilter(event.target.value);
              }}
            >
              <option value="">{fa ? "همه وضعیت‌ها" : "All statuses"}</option>
              <option value="DRAFT">DRAFT</option>
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
          </label>
          {podcasts.map((item) => (
            <div className="admin-row" key={item.id}>
              <span>
                <b>{item.title}</b>
                <small>
                  {item.status} · {item._count.episodes}{" "}
                  {fa ? "قسمت" : "episodes"}
                  {item.isFeatured ? " · Featured" : ""}
                </small>
              </span>
              <span className="admin-actions">
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() =>
                    void action(item.id + "pub", () =>
                      authenticatedRequest(
                        "/admin/podcasts/" + item.id + "/status",
                        {
                          method: "PATCH",
                          body: JSON.stringify({
                            status:
                              item.status === "PUBLISHED"
                                ? "DRAFT"
                                : "PUBLISHED",
                          }),
                        },
                      ),
                    )
                  }
                >
                  {item.status === "PUBLISHED"
                    ? fa
                      ? "لغو انتشار"
                      : "Unpublish"
                    : fa
                      ? "انتشار"
                      : "Publish"}
                </button>
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() =>
                    void action(item.id + "feat", () =>
                      authenticatedRequest(
                        "/admin/podcasts/" + item.id + "/featured",
                        {
                          method: "PATCH",
                          body: JSON.stringify({ featured: !item.isFeatured }),
                        },
                      ),
                    )
                  }
                >
                  {item.isFeatured
                    ? fa
                      ? "حذف از ویژه‌ها"
                      : "Unfeature"
                    : fa
                      ? "انتخاب ویژه"
                      : "Feature"}
                </button>
              </span>
            </div>
          ))}
          <Pagination
            page={pageInfo.page}
            pageSize={pageInfo.pageSize}
            total={pageInfo.total}
            onPage={setPage}
            labelPrev={fa ? "قبلی" : "Previous"}
            labelNext={fa ? "بعدی" : "Next"}
          />
        </section>
      )}

      {section === "episodes" && (
        <section className="admin-panel">
          <h2>{fa ? "مدیریت قسمت‌ها" : "Episode moderation"}</h2>
          <label className="admin-filter-label">
            {fa ? "وضعیت" : "Status"}
            <select
              className="admin-search"
              value={statusFilter}
              onChange={(event) => {
                setPage(1);
                setStatusFilter(event.target.value);
              }}
            >
              <option value="">{fa ? "همه وضعیت‌ها" : "All statuses"}</option>
              <option value="DRAFT">DRAFT</option>
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="PROCESSING">PROCESSING</option>
              <option value="FAILED">FAILED</option>
            </select>
          </label>
          {episodes.map((item) => (
            <div className="admin-row" key={item.id}>
              <span>
                <b>{item.title}</b>
                <small>
                  {item.podcast.title} · {item.status}
                </small>
              </span>
              <button
                type="button"
                disabled={!!busy}
                onClick={() =>
                  void action(item.id, () =>
                    authenticatedRequest(
                      "/admin/episodes/" + item.id + "/status",
                      {
                        method: "PATCH",
                        body: JSON.stringify({
                          status:
                            item.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
                        }),
                      },
                    ),
                  )
                }
              >
                {item.status === "PUBLISHED"
                  ? fa
                    ? "لغو انتشار"
                    : "Unpublish"
                  : fa
                    ? "انتشار"
                    : "Publish"}
              </button>
            </div>
          ))}
          <Pagination
            page={pageInfo.page}
            pageSize={pageInfo.pageSize}
            total={pageInfo.total}
            onPage={setPage}
            labelPrev={fa ? "قبلی" : "Previous"}
            labelNext={fa ? "بعدی" : "Next"}
          />
        </section>
      )}

      {section === "reports" && (
        <section className="admin-panel">
          <label className="admin-filter-label">
            {fa ? "وضعیت گزارش" : "Report status"}
            <select
              className="admin-search"
              value={statusFilter}
              onChange={(event) => {
                setPage(1);
                setStatusFilter(event.target.value);
              }}
            >
              <option value="">{fa ? "همه وضعیت‌ها" : "All statuses"}</option>
              <option value="PENDING">PENDING</option>
              <option value="REVIEWING">REVIEWING</option>
              <option value="RESOLVED">RESOLVED</option>
              <option value="DISMISSED">DISMISSED</option>
            </select>
          </label>
          <div className="admin-panel-title">
            <div>
              <span className="admin-kicker">TRUST & SAFETY</span>
              <h2>{fa ? "صف رسیدگی به گزارش‌ها" : "Moderation queue"}</h2>
            </div>
            <ShieldAlert size={19} />
          </div>
          {reports.map((item) => (
            <div className="admin-report" key={item.id}>
              <div>
                <b>
                  {item.targetType} · {item.reason}
                </b>
                <small>
                  {item.reporter.profile?.displayName || item.reporter.email} ·{" "}
                  {new Date(item.createdAt).toLocaleString(
                    fa ? "fa-IR" : "en-US",
                  )}
                </small>
                {item.details && <p>{item.details}</p>}
                {item.conversationContext ? (
                  <details className="admin-conversation-context">
                    <summary>
                      {fa
                        ? "مشاهده متن مکالمه گزارش‌شده"
                        : "Review reported conversation"}
                    </summary>
                    <small>
                      {item.conversationContext.participants
                        .map((p) => p.displayName)
                        .join(" · ")}
                    </small>
                    {item.conversationContext.messages.map((message) => (
                      <p key={message.id}>
                        <b>
                          {item.conversationContext?.participants.find(
                            (p) => p.id === message.senderId,
                          )?.displayName ?? (fa ? "کاربر" : "User")}
                          :
                        </b>{" "}
                        {message.body}
                        <small>
                          {" "}
                          ·{" "}
                          {new Date(message.createdAt).toLocaleString(
                            fa ? "fa-IR" : "en-US",
                          )}
                        </small>
                      </p>
                    ))}
                  </details>
                ) : null}
                <small>
                  {fa ? "شناسه هدف" : "Target"}: {item.targetId}
                </small>
              </div>
              <div className="admin-actions">
                {(item.targetType === "POST" ||
                  item.targetType === "POST_COMMENT") && (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() =>
                      void action("moderate:" + item.id, () =>
                        authenticatedRequest(
                          `/admin/social/${item.targetType === "POST" ? "posts" : "comments"}/${item.targetId}`,
                          {
                            method: "PATCH",
                            body: JSON.stringify({
                              action: "HIDE",
                              reason: "Removed after moderation review",
                            }),
                          },
                        ),
                      )
                    }
                  >
                    {fa ? "مخفی‌سازی محتوا" : "Hide content"}
                  </button>
                )}
                <select
                  aria-label="Report status"
                  value={item.status}
                  disabled={!!busy}
                  onChange={(event) =>
                    void action(item.id, () =>
                      authenticatedRequest("/admin/reports/" + item.id, {
                        method: "PATCH",
                        body: JSON.stringify({
                          status: event.target.value,
                          resolutionNote: "Reviewed in admin console",
                        }),
                      }),
                    )
                  }
                >
                  <option value="PENDING">PENDING</option>
                  <option value="REVIEWING">REVIEWING</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="DISMISSED">DISMISSED</option>
                </select>
              </div>
            </div>
          ))}
          <Pagination
            page={pageInfo.page}
            pageSize={pageInfo.pageSize}
            total={pageInfo.total}
            onPage={setPage}
            labelPrev={fa ? "قبلی" : "Previous"}
            labelNext={fa ? "بعدی" : "Next"}
          />
        </section>
      )}

      {section === "audit" && (
        <section className="admin-panel">
          <div className="admin-panel-title">
            <div>
              <span className="admin-kicker">ACCOUNTABILITY</span>
              <h2>{fa ? "سوابق اقدامات مدیران" : "Administrator activity"}</h2>
            </div>
            <Activity size={19} />
          </div>
          {audit.map((item, index) => (
            <div className="admin-row" key={String(item.id || index)}>
              <span>
                <b>{String(item.action || "")}</b>
                <small>
                  {String(item.targetType || "")} ·{" "}
                  {String(item.targetId || "")}
                </small>
              </span>
              <small>{String(item.createdAt || "")}</small>
            </div>
          ))}
          <Pagination
            page={pageInfo.page}
            pageSize={pageInfo.pageSize}
            total={pageInfo.total}
            onPage={setPage}
            labelPrev={fa ? "قبلی" : "Previous"}
            labelNext={fa ? "بعدی" : "Next"}
          />
        </section>
      )}

      {section === "navigation" && (
        <section className="admin-panel">
          <div className="admin-panel-title">
            <div>
              <span className="admin-kicker">EXPERIENCE DESIGN</span>
              <h2>
                {fa ? "ساختار منو و ناوبری" : "Navigation & menu settings"}
              </h2>
            </div>
          </div>
          <p className="admin-empty">
            {fa
              ? "آیتم‌های قابل نمایش را برای مهمان، کاربر واردشده و دسکتاپ انتخاب کنید."
              : "Choose which destinations appear for guests, signed-in listeners and desktop users."}
          </p>
          {(
            [
              ["guestMobile", fa ? "منوی موبایل مهمان" : "Guest mobile menu"],
              [
                "memberMobile",
                fa ? "منوی موبایل کاربر واردشده" : "Signed-in mobile menu",
              ],
              [
                "memberDesktop",
                fa ? "منوی دسکتاپ کاربر واردشده" : "Signed-in desktop sidebar",
              ],
            ] as [keyof NavigationSettings, string][]
          ).map(([group, label]) => (
            <div className="admin-navigation-group" key={group}>
              <h3>{label}</h3>
              <div className="admin-navigation-options">
                {NAV_ITEMS.filter(
                  ([id]) =>
                    group !== "guestMobile" ||
                    ["home", "explore", "library", "search"].includes(id),
                ).map(([id, faLabel, enLabel]) => (
                  <label key={id}>
                    <input
                      type="checkbox"
                      checked={navigationSettings[group].includes(id)}
                      onChange={() => toggleNavigationItem(group, id)}
                    />{" "}
                    <span>{fa ? faLabel : enLabel}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
          <div className="admin-navigation-group">
            <h3>
              {fa
                ? "اجزای قابل نمایش رابط کاربری"
                : "Visible interface components"}
            </h3>
            <div className="admin-navigation-options">
              {COMPONENT_ITEMS.map(([key, faLabel, enLabel]) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={componentSettings[key]}
                    onChange={() =>
                      setComponentSettings((current) => ({
                        ...current,
                        [key]: !current[key],
                      }))
                    }
                  />{" "}
                  <span>{fa ? faLabel : enLabel}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="admin-navigation-group">
            <h3>
              {fa
                ? "اسلایدر پادکست‌های محبوب کاوش"
                : "Discovery popular-podcast hero"}
            </h3>
            <div className="admin-navigation-options">
              <label>
                <input
                  type="checkbox"
                  checked={discoveryHeroSettings.enabled}
                  onChange={() =>
                    setDiscoveryHeroSettings((s) => ({
                      ...s,
                      enabled: !s.enabled,
                    }))
                  }
                />
                <span>{fa ? "نمایش اسلایدر" : "Enable hero carousel"}</span>
              </label>
            </div>
            <div className="discovery-admin-fields">
              <label>
                {fa ? "تعداد اسلایدها (۱ تا ۱۲)" : "Number of slides (1–12)"}
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={discoveryHeroSettings.slideCount}
                  onChange={(e) =>
                    setDiscoveryHeroSettings((s) => ({
                      ...s,
                      slideCount: Math.max(
                        1,
                        Math.min(12, Number(e.target.value) || 1),
                      ),
                    }))
                  }
                />
              </label>
              <label>
                {fa
                  ? "مدت نمایش هر اسلاید (میلی‌ثانیه)"
                  : "Slide duration (milliseconds)"}
                <input
                  type="number"
                  min={3000}
                  max={20000}
                  step={500}
                  value={discoveryHeroSettings.intervalMs}
                  onChange={(e) =>
                    setDiscoveryHeroSettings((s) => ({
                      ...s,
                      intervalMs: Math.max(
                        3000,
                        Math.min(20000, Number(e.target.value) || 6000),
                      ),
                    }))
                  }
                />
              </label>
              <label>
                {fa
                  ? "اسلاگ پادکست منتخب (اختیاری)"
                  : "Custom featured podcast slug (optional)"}
                <input
                  type="text"
                  maxLength={120}
                  value={discoveryHeroSettings.selectedPodcastSlug}
                  onChange={(e) =>
                    setDiscoveryHeroSettings((s) => ({
                      ...s,
                      selectedPodcastSlug: e.target.value.trim(),
                    }))
                  }
                  placeholder="podcast-slug"
                />
              </label>
            </div>
            <p className="admin-empty">
              {fa
                ? "در صورت تعیین اسلاگ، آن پادکست در ابتدای اسلایدر نمایش داده می‌شود؛ سایر اسلایدها از پادکست‌های منتخب عمومی پر می‌شوند."
                : "When a slug is set, that podcast is prioritized first; remaining slides are filled from featured public podcasts."}
            </p>
          </div>
          <button
            type="button"
            className="listener-action"
            disabled={navigationSaving}
            onClick={() => void saveNavigationSettings()}
          >
            {navigationSaving
              ? fa
                ? "در حال ذخیره…"
                : "Saving…"
              : fa
                ? "ذخیره تنظیمات رابط کاربری"
                : "Save interface settings"}
          </button>
        </section>
      )}

      {section === "account" && (
        <section className="admin-panel">
          <div className="admin-account-heading">
            <span className="admin-kicker">SECURE ADMIN ACCOUNT</span>
            <h2>{fa ? "پروفایل مدیر سیستم" : "Administrator profile"}</h2>
            <p>
              {fa
                ? "اطلاعات نمایشی و شناسه عمومی حساب مدیریتی را مدیریت کنید. اطلاعات ورود و رمز عبور باید از مسیر امن مدیریت حساب تغییر کند."
                : "Manage your display identity and public handle. Login credentials and password changes must use the secure account workflow."}
            </p>
          </div>
          <div className="admin-account-summary">
            <strong>{identity?.profile?.displayName || identity?.email}</strong>
            <span>{identity?.email}</span>
            <small>{identity?.roles.join(" · ")}</small>
          </div>
          <ProfileEditor locale={locale} />
        </section>
      )}
    </main>
  );
}
