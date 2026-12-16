"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { authenticatedRequest } from "@/lib/auth-api";

export default function CreatorInvitationPage({
  params,
}: {
  params: Promise<{ locale: "en" | "fa" }>;
}) {
  const [locale, setLocale] = useState<"en" | "fa">("en");
  const [status, setStatus] = useState<
    "loading" | "ready" | "error" | "accepted"
  >("loading");
  const [details, setDetails] = useState<{
    organization: { name: string };
    role: { name: string };
  } | null>(null);
  const [token, setToken] = useState("");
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
        locale === "fa" ? "دعوت نامعتبر است." : "The invitation is invalid.",
      );
      return;
    }
    setToken(token);
    const url = new URL(window.location.href);
    url.searchParams.delete("token");
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
    void fetch(
      `${process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"}/creator/invitations/validate`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      },
    )
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok)
          throw new Error(payload?.error?.message || "Invitation is invalid");
        setDetails(payload.data);
        setStatus("ready");
      })
      .catch((error) => {
        setStatus("error");
        setMessage(
          error instanceof Error ? error.message : "Invitation is invalid",
        );
      });
  }, [locale]);
  async function accept() {
    if (!token) return;
    try {
      await authenticatedRequest("/organizations/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token }),
      });
      setStatus("accepted");
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error ? error.message : "Unable to accept invitation",
      );
    }
  }
  return (
    <main className="auth-page">
      <section className="auth-card" aria-live="polite">
        <h1>
          {locale === "fa" ? "دعوت تیم سازنده" : "Creator team invitation"}
        </h1>
        {status === "loading" && (
          <p>{locale === "fa" ? "در حال بررسی…" : "Checking invitation…"}</p>
        )}
        {status === "ready" && details && (
          <>
            <p>
              {locale === "fa" ? "دعوت‌شده به" : "Invited to"}:{" "}
              <strong>{details.organization.name}</strong>
            </p>
            <p>
              {locale === "fa" ? "نقش" : "Role"}:{" "}
              <strong>{details.role.name}</strong>
            </p>
            <button className="auth-submit" type="button" onClick={accept}>
              {locale === "fa" ? "پذیرفتن دعوت" : "Accept invitation"}
            </button>
          </>
        )}
        {status === "accepted" && (
          <p>
            {locale === "fa" ? "به تیم اضافه شدی." : "You joined the team."}
          </p>
        )}
        {status === "error" && (
          <p className="auth-error" role="alert">
            {message}
          </p>
        )}
        <Link href={`/${locale}/login`}>
          {locale === "fa" ? "ورود به حساب" : "Sign in"}
        </Link>
      </section>
    </main>
  );
}
