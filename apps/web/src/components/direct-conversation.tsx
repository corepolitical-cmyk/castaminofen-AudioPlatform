"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, Flag, Send, ShieldAlert, Ban } from "lucide-react";
import { authenticatedRequest } from "@/lib/auth-api";
type Message = {
  id: string;
  senderId: string;
  body: string;
  createdAt: string;
  isMine: boolean;
  isRead: boolean;
};
type Conversation = {
  id: string;
  participant: {
    id: string;
    profile: { displayName: string; handle: string | null };
  };
};
export function DirectConversation({
  locale,
  conversationId,
}: {
  locale: "fa" | "en";
  conversationId: string;
}) {
  const fa = locale === "fa";
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("harassment");
  const bottom = useRef<HTMLDivElement>(null);
  const lastIncomingId = useRef<string | null>(null);
  const load = useCallback(async () => {
    try {
      const [page, inbox] = await Promise.all([
        authenticatedRequest<{ items: Message[] }>(
          "/messages/conversations/" +
            encodeURIComponent(conversationId) +
            "/messages",
        ),
        authenticatedRequest<{ items: Conversation[] }>(
          "/messages/conversations",
        ),
      ]);
      setMessages(page.items);
      setConversation(inbox.items.find((x) => x.id === conversationId) ?? null);
      const latestIncoming = [...page.items]
        .reverse()
        .find((message) => !message.isMine);
      if (
        latestIncoming &&
        latestIncoming.id !== lastIncomingId.current &&
        document.visibilityState === "visible"
      ) {
        lastIncomingId.current = latestIncoming.id;
        await authenticatedRequest(
          "/messages/conversations/" +
            encodeURIComponent(conversationId) +
            "/read",
          { method: "POST" },
        );
      }
      setError("");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : fa
            ? "دریافت پیام‌ها ناموفق بود"
            : "Unable to load messages",
      );
    }
  }, [conversationId, fa]);
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 8_000);
    return () => window.clearInterval(timer);
  }, [load]);
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);
  async function send(e: FormEvent) {
    e.preventDefault();
    const clean = body.trim();
    if (!clean || busy) return;
    setBusy(true);
    setError("");
    try {
      const created = await authenticatedRequest<Message>(
        "/messages/conversations/" +
          encodeURIComponent(conversationId) +
          "/messages",
        { method: "POST", body: JSON.stringify({ body: clean }) },
      );
      setMessages((old) => [...old, created]);
      setBody("");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : fa
            ? "ارسال پیام ناموفق بود"
            : "Unable to send message",
      );
    } finally {
      setBusy(false);
    }
  }
  async function blockParticipant() {
    if (!conversation?.participant.id || busy) return;
    const ok = window.confirm(
      fa
        ? "با مسدودسازی این کاربر، دسترسی دوطرفه به این مکالمه قطع می‌شود. ادامه می‌دهید؟"
        : "Blocking this user disables access to this conversation for both sides. Continue?",
    );
    if (!ok) return;
    setBusy(true);
    try {
      await authenticatedRequest(
        `/social/users/${encodeURIComponent(conversation.participant.id)}/block`,
        { method: "POST" },
      );
      router.push(`/${locale}/messages`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to block user");
    } finally {
      setBusy(false);
    }
  }
  async function report() {
    setBusy(true);
    try {
      await authenticatedRequest(
        "/messages/conversations/" +
          encodeURIComponent(conversationId) +
          "/report",
        { method: "POST", body: JSON.stringify({ reason: reportReason }) },
      );
      setReportOpen(false);
      setError(fa ? "گزارش مکالمه ثبت شد." : "Conversation reported.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Report failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="listener-page messages-page">
      <header className="listener-header conversation-header">
        <Link className="listener-back" href={`/${locale}/messages`}>
          <ArrowLeft size={16} />
          {fa ? "همه مکالمات" : "All conversations"}
        </Link>
        <div>
          <span className="listener-eyebrow">
            {fa ? "گفت‌وگوی خصوصی" : "PRIVATE CHAT"}
          </span>
          <h1>
            {conversation?.participant.profile.displayName ??
              (fa ? "مکالمه" : "Conversation")}
          </h1>
        </div>
        <div className="conversation-safety-actions">
          <button
            className="listener-secondary-action"
            onClick={() => setReportOpen((v) => !v)}
          >
            <Flag size={15} />
            {fa ? "گزارش مکالمه" : "Report chat"}
          </button>
          <button
            className="listener-secondary-action"
            disabled={busy || !conversation}
            onClick={() => void blockParticipant()}
          >
            <Ban size={15} />
            {fa ? "مسدودسازی کاربر" : "Block user"}
          </button>
        </div>
      </header>
      {reportOpen ? (
        <section className="messages-report">
          <ShieldAlert size={18} />
          <select
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
          >
            <option value="harassment">
              {fa ? "آزار و اذیت" : "Harassment"}
            </option>
            <option value="spam">{fa ? "هرزنامه" : "Spam"}</option>
            <option value="threats">{fa ? "تهدید" : "Threats"}</option>
            <option value="other">{fa ? "سایر" : "Other"}</option>
          </select>
          <button onClick={() => void report()} disabled={busy}>
            {fa ? "ثبت گزارش" : "Submit report"}
          </button>
        </section>
      ) : null}
      <section className="direct-chat-panel">
        <div className="direct-chat-messages">
          {messages.map((m) => (
            <article
              key={m.id}
              className={`direct-message${m.isMine ? " mine" : ""}`}
            >
              <p>{m.body}</p>
              <small>
                <time>
                  {new Date(m.createdAt).toLocaleTimeString(locale, {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </time>
                {m.isMine ? (
                  <span>
                    {m.isRead
                      ? fa
                        ? "خوانده‌شده"
                        : "Read"
                      : fa
                        ? "ارسال‌شده"
                        : "Sent"}
                  </span>
                ) : null}
              </small>
            </article>
          ))}
          <div ref={bottom} />
        </div>
        <form className="direct-message-compose" onSubmit={send}>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={4000}
            rows={2}
            placeholder={fa ? "پیام خود را بنویسید…" : "Write a message…"}
            aria-label={fa ? "متن پیام" : "Message text"}
          />
          <button type="submit" disabled={busy || !body.trim()}>
            <Send size={17} />
            <span>{fa ? "ارسال" : "Send"}</span>
          </button>
        </form>
        {error ? (
          <p className="listener-error" role="status">
            {error}
          </p>
        ) : null}
        <small className="listener-muted messages-security-note">
          {fa
            ? "این فضا فقط برای پیام متنی است. در صورت مسدودسازی هر یک از طرفین، ارسال و مشاهده مکالمه متوقف می‌شود."
            : "Text-only messaging. Blocking either participant disables access and sending."}
        </small>
      </section>
    </main>
  );
}
