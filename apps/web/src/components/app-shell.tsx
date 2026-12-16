"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Compass,
  Headphones,
  Library,
  MessageCircle,
  MessagesSquare,
  Mic2,
  Search,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { HeaderSearch } from "@/components/header-search";
import { NotificationMenu } from "@/components/notification-menu";
import { AccountMenu } from "@/components/account-menu";
import { GlobalPlayer } from "@/components/global-player";
import { usePlayerStore } from "@/lib/player-store";
import { useAuthStore } from "@/lib/auth-store";

type NavItem = {
  id: string;
  href: string;
  label: string;
  icon: typeof Compass;
  match: string;
};
type NavigationConfig = {
  guestMobile: string[];
  memberMobile: string[];
  memberDesktop: string[];
};
type ComponentConfig = {
  globalPlayer: boolean;
  notifications: boolean;
  footer: boolean;
  globalSearch: boolean;
};
const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/$/, "");
const DEFAULT_NAV: NavigationConfig = {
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
const DEFAULT_COMPONENTS: ComponentConfig = {
  globalPlayer: true,
  notifications: true,
  footer: true,
  globalSearch: true,
};

export function AppShell({
  locale,
  children,
}: {
  locale: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const fa = locale === "fa";
  const user = useAuthStore((state) => state.user);
  const [navigationConfig, setNavigationConfig] =
    useState<NavigationConfig>(DEFAULT_NAV);
  const [componentConfig, setComponentConfig] =
    useState<ComponentConfig>(DEFAULT_COMPONENTS);
  const isAuth = /\/(login|register)\/?$/.test(pathname);

  useEffect(() => {
    if (!componentConfig.globalPlayer) usePlayerStore.getState().pause();
  }, [componentConfig.globalPlayer]);
  useEffect(() => {
    let active = true;
    fetch(`${API}/catalog/ui/navigation`)
      .then((response) => (response.ok ? response.json() : null))
      .then(
        (
          body: {
            data?: {
              navigation?: NavigationConfig;
              components?: ComponentConfig;
            };
          } | null,
        ) => {
          if (active && body?.data?.navigation)
            setNavigationConfig(body.data.navigation);
          if (active && body?.data?.components)
            setComponentConfig(body.data.components);
        },
      )
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  if (isAuth) return children;

  const profileHref = user?.profile?.handle
    ? `/${locale}/profiles/${user.profile.handle}`
    : `/${locale}/dashboard`;
  const primary: NavItem[] = [
    {
      id: "home",
      href: `/${locale}`,
      label: fa ? "خانه" : "Home",
      icon: Compass,
      match: "home",
    },
    {
      id: "explore",
      href: `/${locale}/explore`,
      label: fa ? "کاوش" : "Explore",
      icon: Sparkles,
      match: "explore",
    },
    {
      id: "library",
      href: `/${locale}/library`,
      label: fa ? "کتابخانه" : "Library",
      icon: Library,
      match: "library",
    },
    {
      id: "search",
      href: `/${locale}/search`,
      label: fa ? "جستجو" : "Search",
      icon: Search,
      match: "search",
    },
    ...(user
      ? [
          {
            id: "profile",
            href: profileHref,
            label: fa ? "پروفایل" : "Profile",
            icon: UserRound,
            match: "profile",
          },
        ]
      : []),
  ];
  const secondary: NavItem[] = user
    ? [
        {
          id: "community",
          href: `/${locale}/community`,
          label: fa ? "جامعه" : "Community",
          icon: MessageCircle,
          match: "community",
        },
        {
          id: "groups",
          href: `/${locale}/groups`,
          label: fa ? "گروه‌ها" : "Groups",
          icon: Users,
          match: "groups",
        },
        {
          id: "messages",
          href: `/${locale}/messages`,
          label: fa ? "پیام‌ها" : "Messages",
          icon: MessagesSquare,
          match: "messages",
        },
        {
          id: "dashboard",
          href: `/${locale}/dashboard`,
          label: fa ? "داشبورد" : "Dashboard",
          icon: Headphones,
          match: "dashboard",
        },
        {
          id: "studio",
          href: `/${locale}/studio`,
          label: fa ? "استودیو" : "Studio",
          icon: Mic2,
          match: "studio",
        },
      ]
    : [
        {
          id: "login",
          href: `/${locale}/login`,
          label: fa ? "ورود" : "Sign in",
          icon: UserRound,
          match: "login",
        },
        {
          id: "register",
          href: `/${locale}/register`,
          label: fa ? "ثبت‌نام" : "Create account",
          icon: Headphones,
          match: "register",
        },
      ];
  const byId = new Map(
    [...primary, ...secondary].map((item) => [item.id, item]),
  );
  const configuredMobileIds = user
    ? navigationConfig.memberMobile
    : navigationConfig.guestMobile;
  const mobileIds = (
    configuredMobileIds.includes("search")
      ? configuredMobileIds
      : [...configuredMobileIds.slice(0, 4), "search"]
  ).slice(0, 5);
  const mobileItems = mobileIds
    .map((id) => byId.get(id))
    .filter((item): item is NavItem => Boolean(item));
  const desktopIds = user
    ? navigationConfig.memberDesktop
    : ["home", "explore", "library"];
  const desktopItems = desktopIds
    .map((id) => byId.get(id))
    .filter((item): item is NavItem => Boolean(item));
  const activeOf = (match: string) => {
    if (match === "home")
      return pathname === `/${locale}` || pathname === `/${locale}/`;
    if (match === "profile")
      return pathname.includes("/dashboard") || pathname.includes("/profiles/");
    return pathname.includes(`/${match}`);
  };

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">
        {fa ? "رفتن به محتوا" : "Skip to content"}
      </a>
      <aside className="sidebar">
        <Link
          href={`/${locale}`}
          className={`brand${fa ? " brand-persian-active" : ""}`}
          aria-label={fa ? "خانه کستامینوفن" : "Castaminofen home"}
        >
          <Image
            className="brand-full"
            src="/brand/logo.png"
            alt="Castaminofen"
            width={220}
            height={57}
            priority
          />
          <Image
            className="brand-compact"
            src="/brand/mascot.png"
            alt=""
            width={52}
            height={52}
          />
          {fa ? <span className="brand-persian">کستامینوفن</span> : null}
        </Link>
        <div className="sidebar-caption desktop-only">
          {fa
            ? user
              ? "فضای شما"
              : "کشف پادکست"
            : user
              ? "YOUR SPACE"
              : "DISCOVER"}
        </div>
        <nav
          className="side-nav desktop-nav"
          aria-label={fa ? "ناوبری اصلی" : "Primary navigation"}
        >
          {desktopItems.map(({ id, href, label, icon: Icon, match }) => (
            <Link
              key={id}
              href={href}
              className={`nav-link${activeOf(match) ? " active" : ""}`}
              aria-current={activeOf(match) ? "page" : undefined}
            >
              <Icon size={18} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <nav
          className="side-nav mobile-nav"
          aria-label={fa ? "ناوبری موبایل" : "Mobile navigation"}
        >
          {mobileItems.map(({ id, href, label, icon: Icon, match }) => (
            <Link
              key={id}
              href={href}
              className={`nav-link${activeOf(match) ? " active" : ""}`}
              aria-current={activeOf(match) ? "page" : undefined}
            >
              <Icon size={19} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="note-icon">
              <Headphones size={17} />
            </span>
            <p>{fa ? "نزدیک‌تر گوش کنید." : "Listen closer."}</p>
          </div>
          <span className="version-label">
            {fa ? "راهی تازه برای شنیدن" : "A NEW WAY TO LISTEN"}
          </span>
        </div>
      </aside>
      <section className="main-column">
        <header className="topbar">
          {componentConfig.globalSearch ? (
            <HeaderSearch locale={fa ? "fa" : "en"} />
          ) : null}
          <div className="topbar-actions">
            <AccountMenu locale={fa ? "fa" : "en"} />
            {user && componentConfig.notifications ? (
              <NotificationMenu locale={fa ? "fa" : "en"} />
            ) : null}
          </div>
        </header>

        <main className="page-content" id="main-content">
          {children}
        </main>
        {componentConfig.footer ? (
          <footer className="page-footer">
            <span>© 2026 {fa ? "کستامینوفن" : "CASTAMINOFEN"}</span>
            <span>
              {fa ? "نزدیک‌تر بشنو" : "LISTEN CLOSER"}{" "}
              <span className="footer-dot">●</span>
            </span>
          </footer>
        ) : null}
      </section>
      {componentConfig.globalPlayer ? (
        <GlobalPlayer locale={fa ? "fa" : "en"} />
      ) : null}
    </div>
  );
}
