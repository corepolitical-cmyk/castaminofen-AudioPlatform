"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MessageCircle, RefreshCw } from "lucide-react";
import { authenticatedRequest } from "@/lib/auth-api";
type ChatRequest = {
  id: string;
  message: string | null;
  createdAt: string;
  status: "PENDING" | "ACCEPTED" | "DECLINED";
  sender?: {
    id: string;
    profile: { displayName: string; handle: string | null } | null;
  };
  recipient?: {
    id: string;
    profile: { displayName: string; handle: string | null } | null;
  };
};
type Conversation = {
  id: string;
  participant: {
    id: string;
    profile: {
      displayName: string;
      handle: string | null;
      avatarKey?: string | null;
    };
  };
  lastMessage: { body: string; createdAt: string; isRead: boolean } | null;
  unreadCount: number;
  updatedAt: string;
};
export function MessagesInbox({ locale }: { locale: "fa" | "en" }) {
  const fa = locale === "fa";
  const [items, setItems] = useState<Conversation[]>([]);
  const [requests, setRequests] = useState<ChatRequest[]>([]);
  const [sentRequests, setSentRequests] = useState<ChatRequest[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  async function load() {
    setBusy(true);
    setError("");
    try {
      const [result, chatRequests] = await Promise.all([
        authenticatedRequest<{ items: Conversation[] }>(
          "/messages/conversations",
        ),
        authenticatedRequest<{ received: ChatRequest[]; sent: ChatRequest[] }>(
          "/messages/requests",
        ),
      ]);
      setItems(result.items);
      setRequests(chatRequests.received);
      setSentRequests(chatRequests.sent);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : fa
            ? "بارگذاری مکالمات ناموفق بود"
            : "Unable to load conversations",
      );
    } finally {
      setBusy(false);
    }
  }
  async function respond(requestId: string, status: "ACCEPTED" | "DECLINED") {
    try {
      await authenticatedRequest(`/messages/requests/${requestId}`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      await load();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : fa
            ? "ثبت پاسخ ناموفق بود"
            : "Unable to update request",
      );
    }
  }
  useEffect(() => {
    void load();
  }, []);
  return (
    <main className="listener-page messages-page">
      <header className="listener-header">
        <span className="listener-eyebrow">
          {fa ? "ارتباط خصوصی" : "PRIVATE CONNECTIONS"}
        </span>
        <h1>{fa ? "پیام‌ها" : "Messages"}</h1>
        <p className="listener-muted">
          {fa
            ? "گفت‌وگوهای خصوصی و یک‌به‌یک شما"
            : "Your private one-to-one conversations"}
        </p>
      </header>
      {requests.length > 0 && (
        <section className="messages-panel">
          <div className="messages-panel-head">
            <h2>{fa ? "درخواست‌های گفتگو" : "Chat requests"}</h2>
          </div>
          {requests.map((request) => (
            <article className="conversation-row" key={request.id}>
              <span className="conversation-main">
                {request.sender?.profile?.handle ? (
                  <Link
                    href={`/${locale}/profiles/${request.sender.profile.handle}`}
                  >
                    <strong>
                      {request.sender.profile.displayName ??
                        (fa ? "کاربر" : "User")}
                    </strong>
                  </Link>
                ) : (
                  <strong>
                    {request.sender?.profile?.displayName ??
                      (fa ? "کاربر" : "User")}
                  </strong>
                )}
                <small>
                  {request.message ?? (fa ? "درخواست گفتگو" : "Wants to chat")}
                </small>
              </span>
              <span className="conversation-meta">
                <button
                  className="listener-action"
                  onClick={() => void respond(request.id, "ACCEPTED")}
                >
                  {fa ? "پذیرش" : "Accept"}
                </button>
                <button
                  className="listener-secondary-action"
                  onClick={() => void respond(request.id, "DECLINED")}
                >
                  {fa ? "رد" : "Decline"}
                </button>
              </span>
            </article>
          ))}
        </section>
      )}
      {sentRequests.length > 0 && (
        <section className="messages-panel">
          <div className="messages-panel-head">
            <h2>{fa ? "درخواست‌های ارسال‌شده" : "Sent chat requests"}</h2>
          </div>
          {sentRequests.map((request) => (
            <article className="conversation-row" key={request.id}>
              <span className="conversation-main">
                {request.recipient?.profile?.handle ? (
                  <Link
                    href={`/${locale}/profiles/${request.recipient.profile.handle}`}
                  >
                    <strong>
                      {request.recipient.profile.displayName ??
                        (fa ? "کاربر" : "User")}
                    </strong>
                  </Link>
                ) : (
                  <strong>
                    {request.recipient?.profile?.displayName ??
                      (fa ? "کاربر" : "User")}
                  </strong>
                )}
                <small>
                  {request.message ?? (fa ? "درخواست گفتگو" : "Chat request")}
                </small>
              </span>
              <span className="conversation-meta">
                {request.status === "PENDING"
                  ? fa
                    ? "در انتظار"
                    : "Pending"
                  : request.status === "ACCEPTED"
                    ? fa
                      ? "پذیرفته شد"
                      : "Accepted"
                    : fa
                      ? "رد شد"
                      : "Declined"}
              </span>
            </article>
          ))}
        </section>
      )}
      <section className="messages-panel">
        <div className="messages-panel-head">
          <h2>{fa ? "مکالمات" : "Conversations"}</h2>
          <button
            className="listener-secondary-action"
            onClick={() => void load()}
            disabled={busy}
          >
            <RefreshCw size={15} />
            {fa ? "به‌روزرسانی" : "Refresh"}
          </button>
        </div>
        {busy ? (
          <p className="listener-muted">
            {fa ? "در حال بارگذاری…" : "Loading…"}
          </p>
        ) : error ? (
          <p className="listener-error">{error}</p>
        ) : items.length ? (
          items.map((item) => (
            <article className="conversation-row" key={item.id}>
              <span className="conversation-avatar">
                {item.participant.profile.displayName.slice(0, 1)}
              </span>
              <span className="conversation-main">
                {item.participant.profile.handle ? (
                  <Link
                    href={`/${locale}/profiles/${item.participant.profile.handle}`}
                  >
                    <strong>{item.participant.profile.displayName}</strong>
                  </Link>
                ) : (
                  <strong>{item.participant.profile.displayName}</strong>
                )}
                <small>
                  {item.lastMessage?.body ??
                    (fa ? "هنوز پیامی ارسال نشده" : "No messages yet")}
                </small>
              </span>
              <Link
                className="conversation-meta"
                href={`/${locale}/messages/${item.id}`}
              >
                {item.lastMessage ? (
                  <time>
                    {new Date(item.lastMessage.createdAt).toLocaleDateString(
                      locale,
                    )}
                  </time>
                ) : null}
                {item.unreadCount > 0 ? (
                  <b>{item.unreadCount > 99 ? "99+" : item.unreadCount}</b>
                ) : null}
                {fa ? "بازکردن" : "Open"}
              </Link>
            </article>
          ))
        ) : (
          <div className="messages-empty">
            <MessageCircle size={30} />
            <p>
              {fa
                ? "هنوز مکالمه‌ای ندارید. برای شروع، به پروفایل یک شنونده بروید."
                : "No conversations yet. Visit a listener profile to start a conversation."}
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
