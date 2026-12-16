"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { confirmEmailVerification } from "@/lib/auth-api";

export default function VerifyEmailPage({
  params,
}: {
  params: Promise<{ locale: "en" | "fa" }>;
}) {
  const [locale, setLocale] = useState<"en" | "fa">("en");
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading",
  );
  const [message, setMessage] = useState("");
  useEffect(() => {
    void params
      .then(({ locale: value }) => setLocale(value))
      .catch(() => setLocale("en"));
  }, [params]);
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      setStatus("error");
      setMessage(
        locale === "fa"
          ? "پیوند تأیید نامعتبر است."
          : "The verification link is invalid.",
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
    confirmEmailVerification(token)
      .then(() => {
        setStatus("success");
        setMessage(
          locale === "fa"
            ? "نشانی ایمیل تأیید شد."
            : "Your email address is verified.",
        );
      })
      .catch((error) => {
        setStatus("error");
        setMessage(
          error instanceof Error
            ? error.message
            : locale === "fa"
              ? "پیوند نامعتبر است."
              : "The verification link is invalid.",
        );
      });
  }, [locale]);
  return (
    <main className="auth-page">
      <section className="auth-card" aria-live="polite">
        <h1>
          {status === "success"
            ? locale === "fa"
              ? "تأیید شد"
              : "Email verified"
            : status === "loading"
              ? locale === "fa"
                ? "در حال تأیید…"
                : "Verifying…"
              : locale === "fa"
                ? "خطا"
                : "Verification problem"}
        </h1>
        {message && <p>{message}</p>}
        <Link className="auth-submit" href={`/${locale}/login`}>
          {locale === "fa" ? "ورود" : "Sign in"}
        </Link>
      </section>
    </main>
  );
}
