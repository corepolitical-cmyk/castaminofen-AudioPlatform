"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authenticatedRequest } from "@/lib/auth-api";
import { useAuthStore } from "@/lib/auth-store";
import { ReportButton } from "@/components/community-safety";
import {
  Camera,
  Pencil,
  Trash2,
  UserRound,
  UserPlus,
  UserCheck,
  MessageCircle,
  Ban,
} from "lucide-react";
const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/$/, "");
type Person = {
  id: string;
  profile: {
    displayName: string;
    handle: string | null;
    avatarKey?: string | null;
  } | null;
};
export function ProfileSocial({
  userId,
  handle,
  initialFollowers,
  initialFollowing,
  locale,
  showOwnerMediaControls = false,
}: {
  userId: string;
  handle: string;
  initialFollowers: number;
  initialFollowing: number;
  locale: "fa" | "en";
  showOwnerMediaControls?: boolean;
}) {
  const fa = locale === "fa";
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [following, setFollowing] = useState(false);
  const [followers, setFollowers] = useState(initialFollowers);
  const [followingCount, setFollowingCount] = useState(initialFollowing);
  const [blocked, setBlocked] = useState(false);
  const [blockedByMe, setBlockedByMe] = useState(false);
  const [blockedByThem, setBlockedByThem] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [chatNotice, setChatNotice] = useState("");
  const [mediaBusy, setMediaBusy] = useState(false);
  const [coverPreview, setCoverPreview] = useState("");
  const [avatarPreview, setAvatarPreview] = useState("");
  const [listKind, setListKind] = useState<"followers" | "following" | null>(
    null,
  );
  const [people, setPeople] = useState<Person[]>([]);
  const [listBusy, setListBusy] = useState(false);
  const owner = user?.id === userId;
  useEffect(() => {
    if (handle)
      fetch(`${API}/profiles/${encodeURIComponent(handle)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((x) => {
          if (x?.data) {
            setFollowers(x.data.followersCount);
            setFollowingCount(x.data.followingCount);
            if (x.data.profile?.coverKey)
              setCoverPreview(
                `${API}/profiles/${encodeURIComponent(handle)}/cover?v=${encodeURIComponent(x.data.profile.coverKey)}`,
              );
            if (x.data.profile?.avatarKey)
              setAvatarPreview(
                `${API}/profiles/${encodeURIComponent(handle)}/avatar?v=${encodeURIComponent(x.data.profile.avatarKey)}`,
              );
          }
        })
        .catch(() => {});
    if (user && !owner)
      authenticatedRequest<{
        isFollowing: boolean;
        isBlocked: boolean;
        blockedByMe: boolean;
        blockedByThem: boolean;
      }>(`/social/users/${userId}/relationship`)
        .then((x) => {
          setFollowing(x.isFollowing);
          setBlocked(x.isBlocked);
          setBlockedByMe(x.blockedByMe);
          setBlockedByThem(x.blockedByThem);
        })
        .catch(() => {});
  }, [user?.id, userId, handle, owner]);
  async function toggleBlock() {
    if (!user) return;
    setBusy(true);
    try {
      await authenticatedRequest(`/social/users/${userId}/block`, {
        method: blockedByMe ? "DELETE" : "POST",
      });
      setBlocked(!blockedByMe);
      setBlockedByMe(!blockedByMe);
      if (!blockedByMe) {
        setFollowers((n) => Math.max(0, n - (following ? 1 : 0)));
        setFollowing(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }
  async function startMessage() {
    if (!user) return;
    setBusy(true);
    setError("");
    setChatNotice("");
    try {
      const result = await authenticatedRequest<{
        requestRequired: boolean;
        conversationId?: string;
      }>("/messages/requests", {
        method: "POST",
        body: JSON.stringify({ recipientId: userId }),
      });
      if (result.conversationId)
        router.push(`/${locale}/messages/${result.conversationId}`);
      else
        setChatNotice(
          fa
            ? "درخواست گفتگو ارسال شد. پس از پذیرش، مکالمه فعال می‌شود."
            : "Chat request sent. The conversation will open after it is accepted.",
        );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : fa
            ? "امکان ارسال درخواست گفتگو وجود ندارد"
            : "Unable to send chat request",
      );
    } finally {
      setBusy(false);
    }
  }
  async function toggleFollow() {
    if (!user) return;
    setBusy(true);
    setError("");
    try {
      await authenticatedRequest(`/social/users/${userId}/follow`, {
        method: following ? "DELETE" : "POST",
      });
      setFollowing(!following);
      setFollowers((n) => Math.max(0, n + (following ? -1 : 1)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }
  async function uploadMedia(file: File | undefined, kind: "avatar" | "cover") {
    if (!file || !user) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      setError(
        fa
          ? "فرمت JPG، PNG یا WebP و حجم مجاز را رعایت کنید."
          : "Use JPG, PNG or WebP within the allowed size.",
      );
      return;
    }
    setMediaBusy(true);
    setError("");
    try {
      const base = `/social/me/${kind}`;
      const grant = await authenticatedRequest<{
        uploadUrl: string;
        objectKey: string;
        fields: Record<string, string>;
      }>(`${base}/upload-url`, {
        method: "POST",
        body: JSON.stringify({ contentType: file.type, size: file.size }),
      });
      const form = new FormData();
      for (const [key, value] of Object.entries(grant.fields))
        form.append(key, value);
      form.append("file", file);
      const put = await fetch(grant.uploadUrl, { method: "POST", body: form });
      if (!put.ok) {
        const detail = (await put.text().catch(() => "")).slice(0, 240);
        throw new Error(
          `Object storage upload failed (HTTP ${put.status})${detail ? `: ${detail}` : ""}`,
        );
      }
      const confirmed = await authenticatedRequest<{ avatarUrl: string }>(
        `${base}/confirm`,
        {
          method: "POST",
          body: JSON.stringify({ objectKey: grant.objectKey }),
        },
      );
      const refreshedUrl = handle
        ? `${API}/profiles/${encodeURIComponent(handle)}/${kind}?v=${Date.now()}`
        : confirmed.avatarUrl;
      if (kind === "cover") setCoverPreview(refreshedUrl);
      else setAvatarPreview(refreshedUrl);
      if (user)
        setUser({
          ...user,
          profile: {
            displayName: user.profile?.displayName ?? "",
            locale: user.profile?.locale ?? locale,
            handle: user.profile?.handle ?? handle ?? null,
            avatarKey:
              kind === "avatar"
                ? grant.objectKey
                : (user.profile?.avatarKey ?? null),
            coverKey:
              kind === "cover"
                ? grant.objectKey
                : (user.profile?.coverKey ?? null),
          },
        });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setMediaBusy(false);
    }
  }
  async function removeMedia(kind: "avatar" | "cover") {
    setMediaBusy(true);
    try {
      await authenticatedRequest(`/social/me/${kind}`, { method: "DELETE" });
      if (kind === "cover") setCoverPreview("");
      else {
        setAvatarPreview("");
        if (user)
          setUser({
            ...user,
            profile: {
              displayName: user.profile?.displayName ?? "",
              locale: user.profile?.locale ?? locale,
              handle: user.profile?.handle ?? handle ?? null,
              avatarKey: null,
              coverKey: user.profile?.coverKey ?? null,
            },
          });
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setMediaBusy(false);
    }
  }
  async function openList(kind: "followers" | "following") {
    if (!user) return;
    setListKind(kind);
    setListBusy(true);
    try {
      const data = await authenticatedRequest<{ items: Person[] }>(
        `/social/users/${userId}/${kind}`,
      );
      setPeople(data.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load list");
      setListKind(null);
    } finally {
      setListBusy(false);
    }
  }
  return (
    <div className="profile-social-actions">
      {!owner && (
        <button
          className="listener-action profile-icon-action"
          title={
            !user
              ? fa
                ? "برای دنبال‌کردن وارد شوید"
                : "Sign in to follow"
              : blocked
                ? fa
                  ? "ارتباط مسدود است"
                  : "Blocked"
                : following
                  ? fa
                    ? "لغو دنبال‌کردن"
                    : "Unfollow"
                  : fa
                    ? "دنبال‌کردن"
                    : "Follow"
          }
          aria-label={
            !user
              ? fa
                ? "برای دنبال‌کردن وارد شوید"
                : "Sign in to follow"
              : blocked
                ? fa
                  ? "ارتباط مسدود است"
                  : "Blocked"
                : following
                  ? fa
                    ? "لغو دنبال‌کردن"
                    : "Unfollow"
                  : fa
                    ? "دنبال‌کردن"
                    : "Follow"
          }
          disabled={!user || busy || blocked}
          onClick={toggleFollow}
        >
          {following ? <UserCheck size={17} /> : <UserPlus size={17} />}
        </button>
      )}
      {!owner && user && (
        <>
          {!blockedByThem && (
            <ReportButton targetType="USER" targetId={userId} locale={locale} />
          )}{" "}
          {!blockedByThem && (
            <button
              className="listener-secondary-action profile-icon-action"
              title={fa ? "درخواست گفتگو" : "Request chat"}
              aria-label={fa ? "درخواست گفتگو" : "Request chat"}
              disabled={busy || blocked}
              onClick={() => void startMessage()}
            >
              <MessageCircle size={17} />
            </button>
          )}
          {!blockedByThem && (
            <button
              className="listener-secondary-action profile-icon-action"
              title={
                blockedByMe
                  ? fa
                    ? "رفع مسدودسازی"
                    : "Unblock"
                  : fa
                    ? "مسدودکردن"
                    : "Block"
              }
              aria-label={
                blockedByMe
                  ? fa
                    ? "رفع مسدودسازی"
                    : "Unblock"
                  : fa
                    ? "مسدودکردن"
                    : "Block"
              }
              disabled={busy}
              onClick={() => void toggleBlock()}
            >
              <Ban size={17} />
            </button>
          )}
        </>
      )}
      <div className="profile-count-group">
        <button
          className="profile-count-button"
          type="button"
          disabled={!user}
          onClick={() => void openList("followers")}
        >
          <strong>{followers.toLocaleString(locale)}</strong>{" "}
          {fa ? "دنبال‌کننده" : "followers"}
        </button>
        <button
          className="profile-count-button"
          type="button"
          disabled={!user}
          onClick={() => void openList("following")}
        >
          <strong>{followingCount.toLocaleString(locale)}</strong>{" "}
          {fa ? "دنبال‌شونده" : "following"}
        </button>
      </div>
      {owner && showOwnerMediaControls && (
        <div className="profile-owner-media profile-owner-media--overlay">
          <div className="profile-owner-cover-frame">
            <div
              className="profile-owner-cover-preview"
              style={
                coverPreview
                  ? { backgroundImage: `url("${coverPreview}")` }
                  : undefined
              }
              aria-label={
                fa ? "پیش‌نمایش کاور پروفایل" : "Profile cover preview"
              }
            />
            <details className="profile-media-edit">
              <summary
                aria-label={fa ? "ویرایش تصویر کاور" : "Edit cover image"}
                title={fa ? "ویرایش کاور" : "Edit cover"}
              >
                <Pencil size={15} />
              </summary>
              <div className="profile-media-edit-menu">
                <label>
                  <Camera size={14} />
                  {fa ? "بارگذاری کاور" : "Upload cover"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    disabled={mediaBusy}
                    onChange={(e) => {
                      void uploadMedia(e.target.files?.[0], "cover");
                      e.currentTarget.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  disabled={mediaBusy || !coverPreview}
                  onClick={() => void removeMedia("cover")}
                >
                  <Trash2 size={14} />
                  {fa ? "حذف کاور" : "Remove cover"}
                </button>
              </div>
            </details>
          </div>
          <div className="profile-owner-avatar-frame">
            {avatarPreview ? (
              <img
                className="profile-owner-avatar-preview"
                src={avatarPreview}
                alt={fa ? "تصویر پروفایل" : "Profile avatar"}
              />
            ) : (
              <span className="profile-owner-avatar-placeholder">
                <UserRound size={25} />
              </span>
            )}
            <details className="profile-media-edit profile-media-edit--avatar">
              <summary
                aria-label={fa ? "ویرایش تصویر پروفایل" : "Edit profile photo"}
                title={fa ? "ویرایش تصویر پروفایل" : "Edit profile photo"}
              >
                <Pencil size={14} />
              </summary>
              <div className="profile-media-edit-menu">
                <label>
                  <Camera size={14} />
                  {fa ? "بارگذاری تصویر" : "Upload photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    disabled={mediaBusy}
                    onChange={(e) => {
                      void uploadMedia(e.target.files?.[0], "avatar");
                      e.currentTarget.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  disabled={mediaBusy || !avatarPreview}
                  onClick={() => void removeMedia("avatar")}
                >
                  <Trash2 size={14} />
                  {fa ? "حذف تصویر" : "Remove photo"}
                </button>
              </div>
            </details>
          </div>
          {mediaBusy ? (
            <small className="listener-muted" role="status">
              {fa ? "در حال ذخیره تصویر…" : "Saving image…"}
            </small>
          ) : null}
        </div>
      )}
      {error && <small className="listener-error">{error}</small>}
      {chatNotice && (
        <small className="listener-muted" role="status">
          {chatNotice}
        </small>
      )}
      {listKind && (
        <div
          className="profile-list-backdrop"
          role="presentation"
          onClick={() => setListKind(null)}
        >
          <section
            className="profile-list-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={
              listKind === "followers"
                ? fa
                  ? "دنبال‌کنندگان"
                  : "Followers"
                : fa
                  ? "دنبال‌شوندگان"
                  : "Following"
            }
            onClick={(e) => e.stopPropagation()}
          >
            <div className="profile-list-heading">
              <h3>
                {listKind === "followers"
                  ? fa
                    ? "دنبال‌کنندگان"
                    : "Followers"
                  : fa
                    ? "دنبال‌شوندگان"
                    : "Following"}
              </h3>
              <button
                type="button"
                onClick={() => setListKind(null)}
                aria-label={fa ? "بستن" : "Close"}
              >
                ×
              </button>
            </div>
            {listBusy ? (
              <p>{fa ? "در حال بارگذاری…" : "Loading…"}</p>
            ) : people.length ? (
              people.map((person) => (
                <a
                  className="profile-list-person"
                  key={person.id}
                  href={
                    person.profile?.handle
                      ? `/${locale}/profiles/${encodeURIComponent(person.profile.handle)}`
                      : "#"
                  }
                  onClick={(e) => {
                    if (!person.profile?.handle) e.preventDefault();
                  }}
                >
                  <span className="profile-list-avatar">
                    {person.profile?.handle && person.profile.avatarKey ? (
                      <img
                        src={`${API}/profiles/${encodeURIComponent(person.profile.handle)}/avatar?v=${encodeURIComponent(person.profile.avatarKey)}`}
                        alt=""
                      />
                    ) : (
                      <UserRound size={18} />
                    )}
                  </span>
                  <span className="profile-list-person-copy">
                    <strong>
                      {person.profile?.displayName ?? (fa ? "کاربر" : "User")}
                    </strong>
                    {person.profile?.handle ? (
                      <small>@{person.profile.handle}</small>
                    ) : null}
                  </span>
                  <span className="profile-list-open">
                    {fa ? "مشاهده پروفایل" : "View profile"}
                  </span>
                </a>
              ))
            ) : (
              <p className="listener-muted">
                {fa ? "موردی برای نمایش وجود ندارد." : "Nothing to show."}
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
