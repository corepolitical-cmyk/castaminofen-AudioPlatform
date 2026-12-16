"use client";
import Link from "next/link";

import { useEffect, useState } from "react";
import { authenticatedRequest } from "@/lib/auth-api";
import { useAuthStore } from "@/lib/auth-store";
type Notice = {
  id: string;
  type: string;
  entityType: string;
  entityId: string;
  readAt: string | null;
  createdAt: string;
  actor?: {
    profile?: { displayName: string; handle?: string | null } | null;
  } | null;
};
export function SocialNotifications({
  locale,
  onReadOne,
  onReadAll,
}: {
  locale: "fa" | "en";
  onReadOne?: () => void;
  onReadAll?: () => void;
}) {
  const fa = locale === "fa";
  const user = useAuthStore((s) => s.user);
  const [items, setItems] = useState<Notice[]>([]);
  useEffect(() => {
    if (user)
      authenticatedRequest<Notice[]>("/social/notifications?unread=true")
        .then(setItems)
        .catch(() => setItems([]));
  }, [user?.id]);
  async function mark(id: string) {
    await authenticatedRequest(`/social/notifications/${id}/read`, {
      method: "PATCH",
    });
    setItems((rows) => rows.filter((x) => x.id !== id));
    onReadOne?.();
  }
  if (!user) return null;
  async function markAll() {
    await authenticatedRequest("/notifications/read-all", { method: "PATCH" });
    setItems([]);
    onReadAll?.();
  }
  return (
    <div className="simple-list">
      {items.length > 0 && (
        <button onClick={() => void markAll()}>
          {fa ? "خواندن همه" : "Mark all as read"}
        </button>
      )}
      {items.map((n) => (
        <div key={n.id}>
          <span>
            <strong>
              {n.actor?.profile?.displayName ??
                (fa ? "یک کاربر" : "A listener")}
            </strong>
            <span>{label(n.type, fa)}</span>
          </span>
          {n.type === "GROUP_POST" || n.type === "GROUP_ACTIVITY" ? (
            <Link
              href={`/${locale}/groups/${n.entityId}`}
              onClick={() => void mark(n.id)}
            >
              {fa ? "مشاهده گروه" : "Open group"}
            </Link>
          ) : n.type === "DIRECT_MESSAGE" ? (
            <Link
              href={`/${locale}/messages/${n.entityId}`}
              onClick={() => void mark(n.id)}
            >
              {fa ? "مشاهده پیام" : "Open message"}
            </Link>
          ) : null}
          <button onClick={() => void mark(n.id)}>
            {fa ? "خواندم" : "Mark read"}
          </button>
        </div>
      ))}
      {!items.length && (
        <p className="listener-muted">
          {fa ? "اعلان خوانده‌نشده‌ای ندارید." : "You are all caught up."}
        </p>
      )}
    </div>
  );
}
function label(type: string, fa: boolean) {
  const faLabels: Record<string, string> = {
    POST_LIKE: "پست شما را پسندید",
    POST_COMMENT: "روی پست شما نظر داد",
    POST_REPOST: "پست شما را بازنشر کرد",
    POST_MENTION: "شما را در یک پست منشن کرد",
    COMMENT_MENTION: "شما را در یک دیدگاه منشن کرد",
    NEW_FOLLOWER: "شما را دنبال کرد",
    COMMENT_REPLY: "به کامنت شما پاسخ داد",
    COMMENT_LIKE: "کامنت شما را پسندید",
    DISCUSSION_REPLY: "در بحث شما پاسخ داد",
    FOLLOWED_CREATOR_NEW_EPISODE: "قسمت تازه‌ای منتشر کرد",
    DIRECT_MESSAGE: "برای شما پیام فرستاد",
    GROUP_POST: "در گروه شما پست جدیدی منتشر شد",
    GROUP_ACTIVITY: "در گروه شما فعالیت تازه‌ای ثبت شد",
    GROUP_INVITE: "به یک گروه دعوت شدید",
  };
  const enLabels: Record<string, string> = {
    POST_LIKE: "liked your post",
    POST_COMMENT: "commented on your post",
    POST_REPOST: "reposted your post",
    POST_MENTION: "mentioned you in a post",
    COMMENT_MENTION: "mentioned you in a comment",
    NEW_FOLLOWER: "followed you",
    COMMENT_REPLY: "replied to your comment",
    COMMENT_LIKE: "liked your comment",
    DISCUSSION_REPLY: "replied to your discussion",
    FOLLOWED_CREATOR_NEW_EPISODE: "published a new episode",
    DIRECT_MESSAGE: "sent you a message",
    GROUP_POST: "published a new group post",
    GROUP_ACTIVITY: "added activity in your group",
    GROUP_INVITE: "invited you to a group",
  };
  return (fa ? faLabels : enLabels)[type] ?? type;
}
