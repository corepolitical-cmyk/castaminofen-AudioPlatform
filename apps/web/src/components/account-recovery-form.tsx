"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  forgotPassword,
  resetPassword,
  validatePasswordReset,
} from "@/lib/auth-api";

export function AccountRecoveryForm({
  locale,
  mode,
}: {
  locale: "en" | "fa";
  mode: "forgot" | "reset";
}) {
  const fa = locale === "fa";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [message, setMessage] = useState("");
  const [token, setToken] = useState("");
  useEffect(() => {
    if (mode !== "reset") return;
    const value =
      new URLSearchParams(window.location.search).get("token") ?? "";
    setToken(value);
    if (!value) {
      setStatus("error");
      setMessage(
        fa ? "پیوند بازنشانی نامعتبر است." : "The reset link is invalid.",
      );
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete("token");
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
    setStatus("loading");
    validatePasswordReset(value)
      .then(() => setStatus("idle"))
      .catch((error) => {
        setStatus("error");
        setMessage(
          error instanceof Error
            ? error.message
            : fa
              ? "پیوند نامعتبر است."
              : "The reset link is invalid.",
        );
      });
  }, [fa, mode]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setStatus("loading");
    setMessage("");
    try {
      if (mode === "forgot") {
        await forgotPassword(email, locale);
        setStatus("success");
        setMessage(
          fa
            ? "اگر حساب واجد شرایطی وجود داشته باشد، دستورالعمل ارسال شد."
            : "If an eligible account exists, password reset instructions were sent.",
        );
      } else {
        if (password !== confirmation)
          throw new Error(
            fa ? "گذرواژه‌ها یکسان نیستند." : "Passwords do not match.",
          );
        await resetPassword(token, password);
        setStatus("success");
        setMessage(
          fa
            ? "گذرواژه بازنشانی شد. همه نشست‌های قبلی پایان یافته‌اند."
            : "Password reset. Existing sessions have been revoked.",
        );
      }
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error
          ? error.message
          : fa
            ? "دوباره تلاش کنید."
            : "Please try again.",
      );
    }
  }
  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="recovery-title">
        <h1 id="recovery-title">
          {mode === "forgot"
            ? fa
              ? "بازیابی گذرواژه"
              : "Recover password"
            : fa
              ? "گذرواژه جدید"
              : "Set a new password"}
        </h1>
        {status === "success" ? (
          <>
            <p role="status">{message}</p>
            <Link className="auth-submit" href={`/${locale}/login`}>
              {fa ? "ورود" : "Sign in"}
            </Link>
          </>
        ) : (
          <form className="auth-form" onSubmit={submit}>
            {mode === "forgot" ? (
              <label className="auth-field">
                <span>{fa ? "نشانی ایمیل" : "Email address"}</span>
                <input
                  type="email"
                  required
                  maxLength={320}
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
            ) : (
              <>
                <label className="auth-field">
                  <span>{fa ? "گذرواژه جدید" : "New password"}</span>
                  <input
                    type="password"
                    required
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <small>
                    {fa ? "حداقل ۱۲ نویسه" : "At least 12 characters"}
                  </small>
                </label>
                <label className="auth-field">
                  <span>{fa ? "تأیید گذرواژه" : "Confirm password"}</span>
                  <input
                    type="password"
                    required
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                    value={confirmation}
                    onChange={(event) => setConfirmation(event.target.value)}
                  />
                </label>
              </>
            )}
            {status === "error" && (
              <p className="auth-error" role="alert">
                {message}
              </p>
            )}
            {mode === "reset" && !token && null}
            <button
              className="auth-submit"
              type="submit"
              disabled={
                status === "loading" ||
                (mode === "reset" && (!token || status === "error"))
              }
            >
              {status === "loading"
                ? fa
                  ? "لطفاً صبر کنید…"
                  : "Please wait…"
                : mode === "forgot"
                  ? fa
                    ? "ارسال دستورالعمل"
                    : "Send reset instructions"
                  : fa
                    ? "بازنشانی گذرواژه"
                    : "Reset password"}
            </button>
          </form>
        )}
        <Link href={`/${locale}/login`}>
          {fa ? "بازگشت به ورود" : "Back to sign in"}
        </Link>
      </section>
    </main>
  );
}
