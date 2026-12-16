"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import {
  changePassword,
  listSessions,
  logout,
  revokeSession,
  type AccountSession,
} from "@/lib/auth-api";
import { formatDate } from "@/lib/format";
import { ConfirmDialog } from "@/components/confirm-dialog";

export function SecuritySettings({ locale }: { locale: "fa" | "en" }) {
  const fa = locale === "fa";
  const currentId = useId();
  const nextId = useId();
  const confirmId = useId();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [sessions, setSessions] = useState<AccountSession[]>([]);
  const [pending, setPending] = useState<AccountSession | null>(null);

  function loadSessions() {
    listSessions()
      .then(setSessions)
      .catch(() => setSessions([]));
  }

  useEffect(() => {
    loadSessions();
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (newPassword.length < 12) {
      setError(
        fa
          ? "گذرواژه جدید باید حداقل ۱۲ نویسه باشد."
          : "The new password must be at least 12 characters.",
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(
        fa
          ? "تأیید گذرواژه با مقدار جدید یکسان نیست."
          : "Password confirmation does not match.",
      );
      return;
    }
    setBusy(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess(
        fa
          ? "گذرواژه به‌روز شد و نشست‌های دیگر باطل شدند."
          : "Password updated. Other sessions were signed out.",
      );
      loadSessions();
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : fa
            ? "تغییر گذرواژه ناموفق بود."
            : "Unable to change password.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirmRevoke() {
    if (!pending) return;
    setBusy(true);
    try {
      const result = await revokeSession(pending.id);
      if (result.currentSession) await logout();
      else loadSessions();
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : fa
            ? "باطل‌کردن نشست ناموفق بود."
            : "Unable to revoke session.",
      );
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  return (
    <div className="security-settings">
      <form className="profile-editor" onSubmit={save} noValidate>
        <label htmlFor={currentId}>
          {fa ? "گذرواژه فعلی" : "Current password"}
          <input
            id={currentId}
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            disabled={busy}
          />
        </label>
        <label htmlFor={nextId}>
          {fa ? "گذرواژه جدید" : "New password"}
          <input
            id={nextId}
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            disabled={busy}
            aria-invalid={newPassword.length > 0 && newPassword.length < 12}
          />
          <small>{fa ? "حداقل ۱۲ نویسه" : "At least 12 characters"}</small>
        </label>
        <label htmlFor={confirmId}>
          {fa ? "تأیید گذرواژه جدید" : "Confirm new password"}
          <input
            id={confirmId}
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            disabled={busy}
            aria-invalid={
              confirmPassword.length > 0 && confirmPassword !== newPassword
            }
          />
        </label>
        <div className="profile-editor-actions">
          <button
            type="submit"
            disabled={busy || !currentPassword || newPassword.length < 12}
          >
            {busy
              ? fa
                ? "در حال ذخیره…"
                : "Updating…"
              : fa
                ? "به‌روزرسانی گذرواژه"
                : "Update password"}
          </button>
          {success ? (
            <small className="profile-save-success" role="status">
              {success}
            </small>
          ) : null}
          {error ? (
            <small className="profile-save-error" role="alert">
              {error}
            </small>
          ) : null}
        </div>
      </form>
      <div className="session-list">
        <h3>{fa ? "نشست‌های فعال" : "Active sessions"}</h3>
        {sessions.map((session) => (
          <div className="admin-row" key={session.id}>
            <span>
              <b>
                {session.isCurrent
                  ? fa
                    ? "این دستگاه"
                    : "This device"
                  : session.userAgent ||
                    (fa ? "دستگاه ناشناس" : "Unknown device")}
              </b>
              <small>
                {fa ? "آخرین فعالیت" : "Last seen"} ·{" "}
                {formatDate(session.lastSeenAt, locale)}
              </small>
            </span>
            <button
              type="button"
              className="listener-secondary-action"
              disabled={busy}
              onClick={() => setPending(session)}
            >
              {session.isCurrent
                ? fa
                  ? "خروج از این دستگاه"
                  : "Sign out here"
                : fa
                  ? "باطل کردن"
                  : "Revoke"}
            </button>
          </div>
        ))}
        {!sessions.length ? (
          <p className="dashboard-muted">
            {fa ? "نشست فعالی پیدا نشد." : "No active sessions were returned."}
          </p>
        ) : null}
      </div>
      <ConfirmDialog
        open={Boolean(pending)}
        title={fa ? "باطل کردن نشست" : "Revoke session"}
        description={
          fa
            ? "این دستگاه از حساب خارج می‌شود. اگر نشست فعلی باشد، باید دوباره وارد شوید."
            : "This device will be signed out. If it is the current session, you will need to sign in again."
        }
        confirmLabel={fa ? "باطل کردن" : "Revoke"}
        cancelLabel={fa ? "انصراف" : "Cancel"}
        busy={busy}
        onConfirm={() => void confirmRevoke()}
        onClose={() => setPending(null)}
      />
    </div>
  );
}
