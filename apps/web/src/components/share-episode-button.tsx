"use client";

import { useState } from "react";
import { Share2, Check } from "lucide-react";

export function ShareEpisodeButton({
  title,
  locale,
}: {
  title: string;
  locale: "fa" | "en";
}) {
  const [copied, setCopied] = useState(false);
  const fa = locale === "fa";
  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share)
        await navigator.share({
          title,
          text: fa
            ? `شنیدن ${title} در Castaminofen`
            : `Listen to ${title} on Castaminofen`,
          url,
        });
      else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      } else
        window.prompt(
          fa ? "پیوند قسمت را کپی کنید:" : "Copy episode link:",
          url,
        );
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      } catch {
        window.prompt(
          fa ? "پیوند قسمت را کپی کنید:" : "Copy episode link:",
          url,
        );
      }
    }
  }
  return (
    <button
      type="button"
      className="listener-action"
      onClick={() => void share()}
    >
      <span>{copied ? <Check size={16} /> : <Share2 size={16} />}</span>
      {copied
        ? fa
          ? "پیوند کپی شد"
          : "Link copied"
        : fa
          ? "اشتراک‌گذاری"
          : "Share"}
    </button>
  );
}
