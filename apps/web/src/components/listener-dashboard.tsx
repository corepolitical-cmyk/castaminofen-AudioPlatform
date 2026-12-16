"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bookmark,
  Clock3,
  Compass,
  Headphones,
  History,
  ListMusic,
  Radio,
  Settings2,
  Sparkles,
} from "lucide-react";
import { authenticatedRequest } from "@/lib/auth-api";
import { useAuthStore } from "@/lib/auth-store";
import { SocialNotifications } from "@/components/social-notifications";
import { ProfilePrivacySettings } from "@/components/profile-privacy-settings";
import { ProfileSocial } from "@/components/profile-social";
import { ProfileEditor } from "@/components/profile-editor";
import { ProfileInterestsEditor } from "@/components/profile-interests-editor";
import { BlockedUsersManager } from "@/components/blocked-users-manager";
import { SecuritySettings } from "@/components/security-settings";
import { formatDate, formatDuration } from "@/lib/format";

type EpisodeRef = {
  id: string;
  title: string;
  podcast: { title: string; slug?: string };
  durationSeconds?: number | null;
  imageUrl?: string | null;
};
type Data = {
  continueListening: {
    id: string;
    positionSeconds: number;
    episode: EpisodeRef;
  }[];
  recentlyPlayed: { id: string; startedAt?: string; episode: EpisodeRef }[];
  favorites: { episode: EpisodeRef }[];
  subscriptions: { podcast: { id: string; title: string; slug: string } }[];
  playlists: {
    id: string;
    title: string;
    slug: string;
    _count: { items: number };
  }[];
  statistics: { listeningSeconds: number; listeningEvents: number };
};
type Locale = "fa" | "en";
type Panel = "listen" | "library" | "account";

export function ListenerDashboard({ locale }: { locale: Locale }) {
  const fa = locale === "fa";
  const ready = useAuthStore((s) => s.initialized);
  const user = useAuthStore((s) => s.user);
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [panel, setPanel] = useState<Panel>("listen");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const requested = new URLSearchParams(window.location.search).get("tab");
    if (
      requested === "account" ||
      requested === "library" ||
      requested === "listen"
    )
      setPanel(requested);
  }, []);
  const avatarUrl =
    user?.profile?.handle && user.profile.avatarKey
      ? `${(process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1").replace(/\/$/, "")}/profiles/${encodeURIComponent(user.profile.handle)}/avatar?v=${encodeURIComponent(user.profile.avatarKey)}`
      : null;

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    authenticatedRequest<Data>("/listener/dashboard")
      .then((result) => {
        if (active) setData(result);
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error ? cause.message : "Unable to load dashboard",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ready, user?.id]);

  const hours = Math.floor((data?.statistics.listeningSeconds ?? 0) / 3600);
  const minutes = Math.floor(
    ((data?.statistics.listeningSeconds ?? 0) % 3600) / 60,
  );
  const stats = useMemo(
    () => [
      {
        label: fa ? "زمان شنیدن" : "Listening time",
        value: `${hours}h ${minutes}m`,
        icon: Clock3,
        note: fa ? "زمان ثبت‌شده" : "Recorded time",
      },
      {
        label: fa ? "جلسه‌های شنیدن" : "Listening sessions",
        value: (data?.statistics.listeningEvents ?? 0).toLocaleString(
          fa ? "fa-IR" : "en-US",
        ),
        icon: Headphones,
        note: fa
          ? "تجمیع‌شده در بازه ۳۰ دقیقه‌ای"
          : "Aggregated within a 30-minute window",
      },
      {
        label: fa ? "علاقه‌مندی‌ها" : "Saved episodes",
        value: (data?.favorites.length ?? 0).toLocaleString(
          fa ? "fa-IR" : "en-US",
        ),
        icon: Bookmark,
        note: fa ? "قسمت‌های ذخیره‌شده" : "Your collection",
      },
      {
        label: fa ? "اشتراک‌ها" : "Subscriptions",
        value: (data?.subscriptions.length ?? 0).toLocaleString(
          fa ? "fa-IR" : "en-US",
        ),
        icon: Radio,
        note: fa ? "پادکست‌های دنبال‌شده" : "Podcasts you follow",
      },
    ],
    [data, fa, hours, minutes],
  );

  if (!ready || loading)
    return (
      <main className="listener-page premium-dashboard">
        <div
          className="dashboard-skeleton"
          aria-label={fa ? "در حال بارگذاری داشبورد" : "Loading dashboard"}
        >
          <div />
          <div />
          <div />
          <div />
        </div>
      </main>
    );
  if (!user)
    return (
      <main className="listener-page premium-dashboard">
        <section className="dashboard-hero">
          <span className="listener-eyebrow">CASTAMINOFEN / YOUR SPACE</span>
          <h1>{fa ? "فضای شنیدن شما" : "Your listening space"}</h1>
          <p>
            {fa
              ? "برای مشاهده داشبورد و کتابخانه شخصی وارد حساب شوید."
              : "Sign in to access your personal listening dashboard and library."}
          </p>
          <Link className="listener-action" href={`/${locale}/login`}>
            {fa ? "ورود به حساب" : "Sign in"} <ArrowUpRight size={16} />
          </Link>
        </section>
      </main>
    );

  return (
    <main className="listener-page premium-dashboard">
      <header className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <span className="listener-eyebrow">
            <Sparkles size={13} />{" "}
            {fa ? "فضای شخصی شما" : "YOUR PERSONAL SPACE"}
          </span>
          <h1>
            {fa
              ? `خوش برگشتی، ${user.profile?.displayName ?? "دوست عزیز"}`
              : `Welcome back, ${user.profile?.displayName ?? "listener"}`}
          </h1>
          <p>
            {fa
              ? "شنیدن را از همان‌جایی ادامه بده که متوقف شده بود؛ باقی مسیر را به ما بسپار."
              : "Pick up where you left off. Your next great listen is waiting."}
          </p>
          <div className="dashboard-hero-actions">
            <Link className="listener-action" href={`/${locale}/explore`}>
              {fa ? "کشف پادکست‌ها" : "Explore podcasts"} <Compass size={16} />
            </Link>
            <Link className="dashboard-quiet-link" href={`/${locale}/library`}>
              {fa ? "رفتن به کتابخانه" : "Open library"}{" "}
              <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
        <div className="dashboard-hero-art" aria-hidden="true">
          <div className="dashboard-orbit orbit-a" />
          <div className="dashboard-orbit orbit-b" />
          <div className="dashboard-disc">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" />
            ) : (
              <Headphones size={42} />
            )}
          </div>
          <span className="dashboard-art-caption">
            LISTEN
            <br />
            CLOSER
          </span>
        </div>
      </header>

      {error ? (
        <div className="dashboard-alert" role="alert">
          {error}
          <button type="button" onClick={() => window.location.reload()}>
            {fa ? "تلاش دوباره" : "Retry"}
          </button>
        </div>
      ) : null}

      <nav
        className="dashboard-subnav"
        aria-label={fa ? "بخش‌های داشبورد" : "Dashboard sections"}
      >
        {(
          [
            ["listen", fa ? "شنیدن" : "Listening", Headphones],
            ["library", fa ? "کتابخانه" : "Library", ListMusic],
            ["account", fa ? "حساب" : "Account", Settings2],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            className={panel === key ? "active" : ""}
            aria-current={panel === key ? "page" : undefined}
            onClick={() => setPanel(key)}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </nav>

      {panel === "listen" ? (
        <>
          <section
            className="dashboard-stat-grid"
            aria-label={fa ? "آمار شنیدن" : "Listening overview"}
          >
            {stats.map(({ label, value, icon: Icon, note }) => (
              <article className="dashboard-stat-card" key={label}>
                <span className="dashboard-stat-icon">
                  <Icon size={18} />
                </span>
                <span className="dashboard-stat-label">{label}</span>
                <strong>{value}</strong>
                <small>{note}</small>
              </article>
            ))}
          </section>
          <div className="dashboard-content-grid">
            <section className="dashboard-panel dashboard-panel-featured">
              <div className="dashboard-section-heading">
                <div>
                  <span className="listener-eyebrow">
                    PICK UP WHERE YOU LEFT OFF
                  </span>
                  <h2>{fa ? "ادامه شنیدن" : "Continue listening"}</h2>
                </div>
                <Link href={`/${locale}/library`}>
                  {fa ? "همه موارد" : "View all"} <ArrowUpRight size={14} />
                </Link>
              </div>
              {data?.continueListening.length ? (
                <div className="dashboard-list">
                  {data.continueListening.slice(0, 5).map((item) => {
                    const duration = item.episode.durationSeconds ?? 0;
                    const percent =
                      duration > 0
                        ? Math.min(
                            100,
                            Math.round((item.positionSeconds / duration) * 100),
                          )
                        : 0;
                    return (
                      <Link
                        className="dashboard-list-item"
                        key={item.id}
                        href={`/${locale}/episodes/${item.episode.id}`}
                      >
                        <span className="dashboard-list-art">
                          <Headphones size={19} />
                        </span>
                        <span className="dashboard-list-copy">
                          <strong>{item.episode.title}</strong>
                          <small>{item.episode.podcast.title}</small>
                          <span
                            className="dashboard-progress"
                            aria-hidden="true"
                          >
                            <i style={{ width: `${percent}%` }} />
                          </span>
                        </span>
                        <span className="dashboard-list-meta">
                          {formatDuration(item.positionSeconds, locale)}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className="dashboard-empty">
                  <span>
                    <Headphones size={22} />
                  </span>
                  <div>
                    <strong>
                      {fa
                        ? "هنوز شنیدنی را شروع نکرده‌ای"
                        : "Your listening journey starts here"}
                    </strong>
                    <p>
                      {fa
                        ? "یک پادکست انتخاب کن تا ادامه شنیدن آن در این بخش ثبت شود."
                        : "Start an episode and your progress will appear here."}
                    </p>
                    <Link href={`/${locale}/explore`}>
                      {fa ? "پیدا کردن پادکست" : "Find a podcast"}{" "}
                      <ArrowUpRight size={14} />
                    </Link>
                  </div>
                </div>
              )}
            </section>
            <section className="dashboard-panel">
              <div className="dashboard-section-heading">
                <div>
                  <span className="listener-eyebrow">RECENTLY PLAYED</span>
                  <h2>{fa ? "اخیراً پخش‌شده" : "Recently played"}</h2>
                </div>
                <History size={17} />
              </div>
              {data?.recentlyPlayed.length ? (
                <div className="dashboard-list">
                  {data.recentlyPlayed.slice(0, 6).map((item) => (
                    <Link
                      className="dashboard-list-item"
                      key={item.id}
                      href={`/${locale}/episodes/${item.episode.id}`}
                    >
                      <span className="dashboard-list-art">
                        <Clock3 size={18} />
                      </span>
                      <span className="dashboard-list-copy">
                        <strong>{item.episode.title}</strong>
                        <small>
                          {item.episode.podcast.title}
                          {item.startedAt
                            ? ` · ${formatDate(item.startedAt, locale)}`
                            : ""}
                        </small>
                      </span>
                      <ArrowUpRight size={15} />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="dashboard-muted">
                  {fa
                    ? "تاریخچه پخش پس از شنیدن قسمت‌ها اینجا می‌آید."
                    : "Playback history appears after you listen."}
                </p>
              )}
            </section>
            <section className="dashboard-panel">
              <div className="dashboard-section-heading">
                <div>
                  <span className="listener-eyebrow">CURATED FOR YOU</span>
                  <h2>{fa ? "پیشنهادهای تو" : "Recommended for you"}</h2>
                </div>
                <Sparkles size={17} />
              </div>
              <RecommendationList locale={locale} />
            </section>
            <section className="dashboard-panel">
              <div className="dashboard-section-heading">
                <div>
                  <span className="listener-eyebrow">FROM YOUR COMMUNITY</span>
                  <h2>
                    {fa ? "تازه از دنبال‌شوندگان" : "From your community"}
                  </h2>
                </div>
              </div>
              <SocialFeed locale={locale} />
            </section>
          </div>
        </>
      ) : null}

      {panel === "library" ? (
        <div className="dashboard-content-grid">
          <section className="dashboard-panel">
            <div className="dashboard-section-heading">
              <div>
                <span className="listener-eyebrow">YOUR COLLECTION</span>
                <h2>{fa ? "قسمت‌های ذخیره‌شده" : "Saved episodes"}</h2>
              </div>
              <Link href={`/${locale}/library`}>
                {fa ? "کتابخانه" : "Library"} <ArrowUpRight size={14} />
              </Link>
            </div>
            {data?.favorites.length ? (
              data.favorites.slice(0, 8).map((item) => (
                <Link
                  className="dashboard-list-item"
                  key={item.episode.id}
                  href={`/${locale}/episodes/${item.episode.id}`}
                >
                  <span className="dashboard-list-art saved">
                    <Bookmark size={18} />
                  </span>
                  <span className="dashboard-list-copy">
                    <strong>{item.episode.title}</strong>
                    <small>{item.episode.podcast.title}</small>
                  </span>
                  <ArrowUpRight size={15} />
                </Link>
              ))
            ) : (
              <p className="dashboard-muted">
                {fa
                  ? "قسمت‌هایی را که دوست داری ذخیره کن تا اینجا در دسترس باشند."
                  : "Save episodes you love and they will be collected here."}
              </p>
            )}
          </section>
          <section className="dashboard-panel">
            <div className="dashboard-section-heading">
              <div>
                <span className="listener-eyebrow">YOUR PODCASTS</span>
                <h2>{fa ? "پادکست‌های دنبال‌شده" : "Followed podcasts"}</h2>
              </div>
            </div>
            {data?.subscriptions.length ? (
              <div className="dashboard-chip-list">
                {data.subscriptions.map((item) => (
                  <Link
                    key={item.podcast.id}
                    href={`/${locale}/podcasts/${item.podcast.slug}`}
                  >
                    <span>{item.podcast.title.slice(0, 1)}</span>
                    {item.podcast.title}
                    <ArrowUpRight size={13} />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="dashboard-muted">
                {fa
                  ? "با دنبال‌کردن پادکست‌ها، قسمت‌های تازه را از دست نمی‌دهی."
                  : "Follow podcasts to keep new episodes close."}
              </p>
            )}
          </section>
          <section className="dashboard-panel">
            <div className="dashboard-section-heading">
              <div>
                <span className="listener-eyebrow">YOUR PLAYLISTS</span>
                <h2>{fa ? "پلی‌لیست‌ها" : "Playlists"}</h2>
              </div>
              <ListMusic size={17} />
            </div>
            {data?.playlists.length ? (
              data.playlists.map((item) => (
                <Link
                  className="dashboard-list-item"
                  key={item.id}
                  href={`/${locale}/library/playlists/${item.id}`}
                >
                  <span className="dashboard-list-art playlist">
                    <ListMusic size={18} />
                  </span>
                  <span className="dashboard-list-copy">
                    <strong>{item.title}</strong>
                    <small>
                      {item._count.items} {fa ? "قسمت" : "episodes"}
                    </small>
                  </span>
                  <ArrowUpRight size={15} />
                </Link>
              ))
            ) : (
              <p className="dashboard-muted">
                {fa
                  ? "برای حال‌وهوای مختلف پلی‌لیست بساز."
                  : "Create playlists for every mood and moment."}
              </p>
            )}
          </section>
          <section className="dashboard-panel">
            <div className="dashboard-section-heading">
              <div>
                <span className="listener-eyebrow">HISTORY</span>
                <h2>{fa ? "تاریخچه شنیدن" : "Listening history"}</h2>
              </div>
            </div>
            {data?.recentlyPlayed.length ? (
              data.recentlyPlayed.map((item) => (
                <Link
                  className="dashboard-list-item"
                  key={`h-${item.id}`}
                  href={`/${locale}/episodes/${item.episode.id}`}
                >
                  <span className="dashboard-list-art">
                    <History size={18} />
                  </span>
                  <span className="dashboard-list-copy">
                    <strong>{item.episode.title}</strong>
                    <small>{item.episode.podcast.title}</small>
                  </span>
                </Link>
              ))
            ) : (
              <p className="dashboard-muted">
                {fa
                  ? "تاریخچه کامل در کتابخانه نیز در دسترس است."
                  : "Full history is also available in your library."}
              </p>
            )}
          </section>
        </div>
      ) : null}

      {panel === "account" ? (
        <>
          <section className="dashboard-panel dashboard-profile-panel">
            <div className="dashboard-section-heading">
              <div>
                <span className="listener-eyebrow">ACCOUNT & IDENTITY</span>
                <h2>{fa ? "پروفایل و حساب کاربری" : "Profile & account"}</h2>
              </div>
              {user.profile?.handle ? (
                <Link href={`/${locale}/profiles/${user.profile.handle}`}>
                  {fa ? "مشاهده پروفایل" : "View public profile"}{" "}
                  <ArrowUpRight size={14} />
                </Link>
              ) : null}
            </div>
            <details className="account-accordion" open>
              <summary>
                {fa ? "هویت و تصاویر پروفایل" : "Profile identity & images"}
              </summary>
              <div className="account-accordion__body">
                <ProfileSocial
                  userId={user.id}
                  handle={user.profile?.handle ?? ""}
                  initialFollowers={0}
                  initialFollowing={0}
                  locale={locale}
                  showOwnerMediaControls
                />
                <ProfileEditor locale={locale} />
              </div>
            </details>
            <details className="account-accordion">
              <summary>{fa ? "علایق و موضوعات" : "Interests & topics"}</summary>
              <div className="account-accordion__body">
                <ProfileInterestsEditor locale={locale} />
              </div>
            </details>
            <details className="account-accordion">
              <summary>{fa ? "کاربران مسدودشده" : "Blocked users"}</summary>
              <div className="account-accordion__body">
                <BlockedUsersManager locale={locale} />
              </div>
            </details>
            <details className="account-accordion">
              <summary>{fa ? "حریم خصوصی" : "Privacy controls"}</summary>
              <div className="account-accordion__body">
                <p>
                  {fa
                    ? "کنترل کن چه اطلاعاتی از فعالیتت نمایش داده شود."
                    : "Choose what others can see about your activity."}
                </p>
                <ProfilePrivacySettings locale={locale} />
              </div>
            </details>
          </section>
          <details className="account-accordion" open>
            <summary>{fa ? "گذرواژه و امنیت" : "Password & security"}</summary>
            <div className="account-accordion__body">
              <SecuritySettings locale={locale} />
            </div>
          </details>
          <details className="account-accordion">
            <summary>
              {fa ? "تنظیمات اعلان‌ها" : "Notification preferences"}
            </summary>
            <div className="account-accordion__body">
              <SocialNotifications locale={locale} />
            </div>
          </details>
        </>
      ) : null}
    </main>
  );
}

function RecommendationList({ locale }: { locale: Locale }) {
  const fa = locale === "fa";
  const [items, setItems] = useState<
    { id: string; title: string; slug: string; author?: string | null }[]
  >([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    authenticatedRequest<{ items: typeof items }>("/listener/recommendations")
      .then((x) => {
        if (active) setItems(x.items);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);
  if (!loaded) return <div className="dashboard-inline-loading" />;
  return items.length ? (
    <div className="dashboard-list">
      {items.slice(0, 5).map((item) => (
        <Link
          className="dashboard-list-item"
          key={item.id}
          href={`/${locale}/podcasts/${item.slug}`}
        >
          <span className="dashboard-list-art recommended">
            <Sparkles size={18} />
          </span>
          <span className="dashboard-list-copy">
            <strong>{item.title}</strong>
            <small>{item.author}</small>
          </span>
          <ArrowUpRight size={15} />
        </Link>
      ))}
    </div>
  ) : (
    <p className="dashboard-muted">
      {fa
        ? "با دنبال‌کردن پادکست‌ها و شنیدن قسمت‌ها، پیشنهادهای مرتبط شکل می‌گیرند."
        : "Recommendations become more relevant as you follow podcasts and listen."}
    </p>
  );
}

function SocialFeed({ locale }: { locale: Locale }) {
  const fa = locale === "fa";
  const [items, setItems] = useState<
    {
      id: string;
      title: string;
      publishedAt?: string | null;
      podcast: { title: string; slug: string };
    }[]
  >([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    authenticatedRequest<{ items: typeof items }>("/social/feed")
      .then((x) => {
        if (active) setItems(x.items);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);
  if (!loaded) return <div className="dashboard-inline-loading" />;
  return items.length ? (
    <div className="dashboard-list">
      {items.slice(0, 5).map((item) => (
        <Link
          className="dashboard-list-item"
          key={item.id}
          href={`/${locale}/episodes/${item.id}`}
        >
          <span className="dashboard-list-art community">
            <Radio size={18} />
          </span>
          <span className="dashboard-list-copy">
            <strong>{item.title}</strong>
            <small>
              {item.podcast.title}
              {item.publishedAt
                ? ` · ${formatDate(item.publishedAt, locale)}`
                : ""}
            </small>
          </span>
          <ArrowUpRight size={15} />
        </Link>
      ))}
    </div>
  ) : (
    <p className="dashboard-muted">
      {fa
        ? "با دنبال‌کردن سازندگان، قسمت‌های تازه آن‌ها اینجا نمایش داده می‌شود."
        : "Follow creators to see their new episodes here."}
    </p>
  );
}
