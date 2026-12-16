"use client";
import { useState } from "react";
import { authenticatedRequest } from "@/lib/auth-api";
export function ReportButton({
  targetType,
  targetId,
  locale,
}: {
  targetType: "USER" | "COMMENT" | "DISCUSSION" | "DISCUSSION_REPLY";
  targetId: string;
  locale: "fa" | "en";
}) {
  const [reason, setReason] = useState("spam");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  async function report() {
    setBusy(true);
    try {
      await authenticatedRequest("/social/reports", {
        method: "POST",
        body: JSON.stringify({ targetType, targetId, reason }),
      });
      setSent(true);
    } catch {
      /* keep the action available for retry */
    } finally {
      setBusy(false);
    }
  }
  return sent ? (
    <small>{locale === "fa" ? "گزارش ثبت شد" : "Reported"}</small>
  ) : (
    <span className="safety-action">
      <select
        aria-label={locale === "fa" ? "دلیل گزارش" : "Report reason"}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      >
        <option value="spam">{locale === "fa" ? "هرزنامه" : "Spam"}</option>
        <option value="harassment">
          {locale === "fa" ? "آزار و اذیت" : "Harassment"}
        </option>
        <option value="hate">{locale === "fa" ? "نفرت‌پراکنی" : "Hate"}</option>
        <option value="misinformation">
          {locale === "fa" ? "اطلاعات گمراه‌کننده" : "Misinformation"}
        </option>
        <option value="other">{locale === "fa" ? "سایر" : "Other"}</option>
      </select>
      <button disabled={busy} onClick={() => void report()}>
        {busy ? "…" : locale === "fa" ? "گزارش" : "Report"}
      </button>
    </span>
  );
}
