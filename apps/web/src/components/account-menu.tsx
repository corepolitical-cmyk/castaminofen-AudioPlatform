"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { authenticatedRequest, logout } from "@/lib/auth-api";
import { useAuthStore } from "@/lib/auth-store";
import { ThemeToggle } from "@/components/theme-toggle";

export function AccountMenu({ locale }: { locale: "en" | "fa" }) {
  const fa = locale === "fa";
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [adminAuthorized, setAdminAuthorized] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const apiBase = (
    process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
  ).replace(/\/$/, "");
  const [profileAvatarUrl, setProfileAvatarUrl] = useState<string | null>(null);
  const avatarUrl =
    profileAvatarUrl ??
    (user?.profile?.handle && user.profile.avatarKey
      ? `${apiBase}/profiles/${encodeURIComponent(user.profile.handle)}/avatar?v=${encodeURIComponent(user.profile.avatarKey)}`
      : null);

  useEffect(() => {
    let active = true;
    setProfileAvatarUrl(null);
    if (!user)
      return () => {
        active = false;
      };
    // The auth bootstrap may omit avatarKey; fetch the canonical profile so the
    // global account button can recover the latest avatar without requiring a reload.
    authenticatedRequest<{
      handle?: string | null;
      avatarKey?: string | null;
      profile?: { handle?: string | null; avatarKey?: string | null } | null;
    }>("/social/me/profile")
      .then((result) => {
        // The API returns the profile object directly; accept the wrapped shape too
        // for compatibility with deployments using the standard data envelope.
        const profile = result.profile ?? result;
        if (!active || !profile.handle || !profile.avatarKey) return;
        const nextUrl = `${apiBase}/profiles/${encodeURIComponent(profile.handle)}/avatar?v=${encodeURIComponent(profile.avatarKey)}`;
        setProfileAvatarUrl(nextUrl);
      })
      .catch(() => {
        if (active) setProfileAvatarUrl(null);
      });
    return () => {
      active = false;
    };
  }, [user?.id, apiBase]);

  useEffect(() => {
    let active = true;
    setAdminAuthorized(false);
    if (!user)
      return () => {
        active = false;
      };
    authenticatedRequest<{ roles: string[] }>("/admin/me")
      .then((identity) => {
        if (active)
          setAdminAuthorized(
            identity.roles.some((role) =>
              ["SUPER_ADMIN", "PLATFORM_ADMIN", "MODERATOR"].includes(role),
            ),
          );
      })
      .catch(() => {
        if (active) setAdminAuthorized(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!initialized) return null;
  if (!user) {
    return (
      <div className="account-actions">
        <Link className="account-link" href={`/${locale}/login`}>
          {fa ? "ورود" : "Sign in"}
        </Link>
        <Link
          className="account-link account-link-primary"
          href={`/${locale}/register`}
        >
          {fa ? "ثبت‌نام" : "Join"}
        </Link>
      </div>
    );
  }

  const initial = (user.profile?.displayName || user.email)
    .slice(0, 1)
    .toUpperCase();
  const signOut = async () => {
    setBusy(true);
    try {
      await logout();
    } catch {
      /* Local credentials are cleared even if the network is unavailable. */
    } finally {
      setBusy(false);
      setOpen(false);
    }
  };

  return (
    <div className="popover-wrap account-actions" ref={ref}>
      <button
        type="button"
        className="avatar"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={fa ? "حساب کاربری" : "Account menu"}
        onClick={() => setOpen((value) => !value)}
      >
        {avatarUrl && avatarUrl !== failedAvatarUrl ? (
          <img
            className="account-avatar-image"
            src={avatarUrl}
            alt=""
            onError={() => setFailedAvatarUrl(avatarUrl)}
          />
        ) : null}
        {!avatarUrl || avatarUrl === failedAvatarUrl ? (
          <span className="account-avatar-fallback">{initial}</span>
        ) : null}
      </button>
      {open ? (
        <div className="popover-panel" id={panelId} role="menu">
          <div className="account-menu-meta">
            <strong>
              {user.profile?.displayName || (fa ? "شنونده" : "Listener")}
            </strong>
            <div>{user.email}</div>
          </div>
          <div className="account-menu-list">
            <Link
              role="menuitem"
              href={`/${locale}/dashboard`}
              onClick={() => setOpen(false)}
            >
              {fa ? "حساب و داشبورد" : "Account & dashboard"}
            </Link>
            <Link
              role="menuitem"
              href={`/${locale}/explore`}
              onClick={() => setOpen(false)}
            >
              {fa ? "کاوش پادکست‌ها" : "Explore podcasts"}
            </Link>
            <Link
              role="menuitem"
              href={`/${locale}/library`}
              onClick={() => setOpen(false)}
            >
              {fa ? "کتابخانه" : "Library"}
            </Link>
            <Link
              role="menuitem"
              href={`/${locale}/library#offline-downloads`}
              onClick={() => setOpen(false)}
            >
              {fa ? "دانلودهای آفلاین" : "Offline downloads"}
            </Link>
            <Link
              role="menuitem"
              href={`/${locale}/community`}
              onClick={() => setOpen(false)}
            >
              {fa ? "جامعه شنوندگان" : "Community"}
            </Link>
            <Link
              role="menuitem"
              href={`/${locale}/groups`}
              onClick={() => setOpen(false)}
            >
              {fa ? "گروه‌ها" : "Groups"}
            </Link>
            <Link
              role="menuitem"
              href={`/${locale}/messages`}
              onClick={() => setOpen(false)}
            >
              {fa ? "پیام‌ها" : "Messages"}
            </Link>
            <Link
              role="menuitem"
              href={`/${locale}/studio`}
              onClick={() => setOpen(false)}
            >
              {fa ? "استودیو" : "Studio"}
            </Link>
            {adminAuthorized ? (
              <Link
                role="menuitem"
                href={`/${locale}/admin`}
                onClick={() => setOpen(false)}
              >
                {fa ? "پنل مدیریت" : "Admin console"}
              </Link>
            ) : null}
            {user.profile?.handle ? (
              <Link
                role="menuitem"
                href={`/${locale}/profiles/${user.profile.handle}`}
                onClick={() => setOpen(false)}
              >
                {fa ? "پروفایل عمومی" : "Public profile"}
              </Link>
            ) : null}
            <button
              type="button"
              role="menuitem"
              onClick={() => void signOut()}
              disabled={busy}
            >
              {fa ? "خروج" : "Sign out"}
            </button>
          </div>
          <div
            className="account-menu-preferences"
            aria-label={fa ? "تنظیمات نمایش" : "Display preferences"}
          >
            <Link
              className="account-menu-locale"
              href={
                fa
                  ? pathname.replace(/^\/fa/, "/en")
                  : pathname.replace(/^\/en/, "/fa")
              }
              hrefLang={fa ? "en" : "fa"}
              aria-label={fa ? "Switch to English" : "تغییر زبان به فارسی"}
            >
              {fa ? "EN" : "فا"}
            </Link>
            <ThemeToggle />
          </div>
        </div>
      ) : null}
    </div>
  );
}
