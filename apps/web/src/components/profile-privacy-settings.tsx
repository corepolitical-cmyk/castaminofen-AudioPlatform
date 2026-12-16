"use client";
import { useEffect, useState } from "react";
import { authenticatedRequest } from "@/lib/auth-api";
type Settings = {
  visibility: "PUBLIC" | "PRIVATE";
  showActivity: boolean;
  showInterests: boolean;
  showSubscriptions: boolean;
  showPlaylists: boolean;
  shareListeningActivity: boolean;
};
type MessagePrivacy = "EVERYONE" | "FOLLOWING" | "FOLLOWERS" | "NOBODY";
export function ProfilePrivacySettings({ locale }: { locale: "fa" | "en" }) {
  const fa = locale === "fa";
  const [settings, setSettings] = useState<Settings>({
    visibility: "PUBLIC",
    showActivity: true,
    showInterests: true,
    showSubscriptions: true,
    showPlaylists: true,
    shareListeningActivity: false,
  });
  const [messagePrivacy, setMessagePrivacy] =
    useState<MessagePrivacy>("FOLLOWING");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    authenticatedRequest<{ messagePrivacy: MessagePrivacy }>(
      "/messages/me/privacy",
    )
      .then((x) => {
        if (active) setMessagePrivacy(x.messagePrivacy);
      })
      .catch(() => {});
    authenticatedRequest<Settings>("/social/me/profile")
      .then((x) => {
        if (active)
          setSettings({
            visibility: x.visibility,
            showActivity: x.showActivity,
            showInterests: x.showInterests ?? true,
            showSubscriptions: x.showSubscriptions ?? true,
            showPlaylists: x.showPlaylists ?? true,
            shareListeningActivity: x.shareListeningActivity ?? false,
          });
      })
      .catch((e) => {
        if (active)
          setError(
            e instanceof Error ? e.message : "Unable to load privacy settings",
          );
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);
  async function save<K extends keyof Settings>(key: K, value: Settings[K]) {
    const previous = settings;
    setSettings((old) => ({ ...old, [key]: value }));
    setBusy(true);
    setError("");
    try {
      await authenticatedRequest("/social/me/privacy", {
        method: "PATCH",
        body: JSON.stringify({ [key]: value }),
      });
    } catch (e) {
      setSettings(previous);
      setError(e instanceof Error ? e.message : "Unable to save settings");
    } finally {
      setBusy(false);
    }
  }
  async function saveMessagePrivacy(value: MessagePrivacy) {
    const previous = messagePrivacy;
    setMessagePrivacy(value);
    setBusy(true);
    setError("");
    try {
      await authenticatedRequest("/messages/me/privacy", {
        method: "PUT",
        body: JSON.stringify({ messagePrivacy: value }),
      });
    } catch (e) {
      setMessagePrivacy(previous);
      setError(
        e instanceof Error ? e.message : "Unable to save message privacy",
      );
    } finally {
      setBusy(false);
    }
  }
  const labels: Record<
    "showActivity" | "showInterests" | "showSubscriptions" | "showPlaylists",
    string
  > = {
    showActivity: fa
      ? "نمایش پست‌ها و فعالیت اجتماعی پروفایل"
      : "Show profile posts and social activity",
    showInterests: fa ? "نمایش علایق صوتی" : "Show listening interests",
    showSubscriptions: fa
      ? "نمایش پادکست‌های موردعلاقه"
      : "Show favorite podcasts",
    showPlaylists: fa ? "نمایش پلی‌لیست‌های عمومی" : "Show public playlists",
  };
  return (
    <div className="privacy-settings">
      {!ready ? (
        <p className="listener-muted">{fa ? "در حال بارگذاری…" : "Loading…"}</p>
      ) : (
        <>
          <label>
            {fa ? "وضعیت پروفایل" : "Profile visibility"}
            <select
              value={settings.visibility}
              disabled={busy}
              onChange={(e) =>
                void save(
                  "visibility",
                  e.target.value as Settings["visibility"],
                )
              }
            >
              <option value="PUBLIC">{fa ? "عمومی" : "Public"}</option>
              <option value="PRIVATE">{fa ? "خصوصی" : "Private"}</option>
            </select>
          </label>
          <div className="privacy-toggle-list">
            {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
              <label className="privacy-toggle" key={key}>
                <input
                  type="checkbox"
                  checked={settings[key]}
                  disabled={busy || settings.visibility === "PRIVATE"}
                  onChange={(e) => void save(key, e.target.checked)}
                />
                {labels[key]}
              </label>
            ))}
          </div>
          <label className="privacy-toggle privacy-listening-consent">
            <input
              type="checkbox"
              checked={settings.shareListeningActivity}
              disabled={busy}
              onChange={(e) =>
                void save("shareListeningActivity", e.target.checked)
              }
            />
            {fa
              ? "اجازه انتشار فعالیت شنیداری در فید اجتماعی"
              : "Allow sharing listening activity in the social feed"}
          </label>
          <label className="message-privacy-control">
            {fa
              ? "چه کسانی می‌توانند گفت‌وگوی جدیدی را با شما شروع کنند؟"
              : "Who can start a new conversation with you?"}
            <select
              value={messagePrivacy}
              disabled={!ready || busy}
              onChange={(e) =>
                void saveMessagePrivacy(e.target.value as MessagePrivacy)
              }
            >
              <option value="EVERYONE">
                {fa ? "همه کاربران" : "Everyone"}
              </option>
              <option value="FOLLOWING">
                {fa
                  ? "فقط افرادی که شما دنبال می‌کنید"
                  : "Only people you follow"}
              </option>
              <option value="FOLLOWERS">
                {fa ? "فقط دنبال‌کنندگان شما" : "Only your followers"}
              </option>
              <option value="NOBODY">{fa ? "هیچ‌کس" : "Nobody"}</option>
            </select>
          </label>
          <small className="listener-muted">
            {fa
              ? "این تنظیم فقط شروع مکالمه جدید را کنترل می‌کند؛ مکالمات موجود تا زمان مسدودسازی قابل ادامه هستند. مسدودسازی از ارسال پیام در هر مکالمه جلوگیری می‌کند."
              : "This controls new conversations only. Existing conversations remain available unless either participant blocks the other."}
          </small>
          <small className="listener-muted">
            {fa
              ? "تاریخچه شنیدن همیشه خصوصی است؛ فقط با فعال‌کردن رضایت بالا، یک پست جداگانه از فعالیت انتخابی شما منتشر می‌شود. با غیرفعال‌کردن آن، پست‌های فعالیت شنیداری قبلی نیز از فید حذف می‌شوند."
              : "Listening history remains private. Only a separate post can be shared after explicit opt-in. Turning this off also removes previously shared listening-activity posts."}
          </small>
          <small className="listener-muted">
            {fa
              ? "در حالت خصوصی، پروفایل و محتوای آن برای دیگران قابل مشاهده نیست."
              : "A private profile and its content are hidden from other users."}
          </small>
        </>
      )}
      {error && (
        <small className="listener-error" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
