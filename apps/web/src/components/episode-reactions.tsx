"use client";

import { useEffect, useState } from "react";
import { authenticatedRequest } from "@/lib/auth-api";
import { useAuthStore } from "@/lib/auth-store";

type Reaction = "LIKE" | "LOVE" | "INSIGHTFUL" | "LAUGH";
type Summary = {
  counts: Record<Reaction, number>;
  total: number;
  myReaction: Reaction | null;
};
const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1"
).replace(/\/$/, "");
const choices: { value: Reaction; emoji: string; fa: string; en: string }[] = [
  { value: "LIKE", emoji: "👍", fa: "پسندیدم", en: "Like" },
  { value: "LOVE", emoji: "❤️", fa: "دوست داشتم", en: "Love" },
  { value: "INSIGHTFUL", emoji: "💡", fa: "آموزنده بود", en: "Insightful" },
  { value: "LAUGH", emoji: "😂", fa: "خنده‌دار بود", en: "Funny" },
];

export function EpisodeReactions({
  episodeId,
  locale,
}: {
  episodeId: string;
  locale: "fa" | "en";
}) {
  const fa = locale === "fa";
  const user = useAuthStore((s) => s.user);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch(
          `${API}/social/episodes/${encodeURIComponent(episodeId)}/reactions`,
          { cache: "no-store" },
        );
        if (!response.ok) throw new Error("Could not load reactions");
        const body = (await response.json()) as { data?: Summary };
        if (active && body.data) setSummary(body.data);
        if (active && user) {
          try {
            const mine = await authenticatedRequest<Summary>(
              `/social/episodes/${episodeId}/reaction`,
            );
            if (active) setSummary(mine);
          } catch {
            /* summary remains public when session refresh is in progress */
          }
        }
      } catch {
        if (active)
          setError(
            fa ? "بارگذاری واکنش‌ها ممکن نشد." : "Could not load reactions.",
          );
      }
    })();
    return () => {
      active = false;
    };
  }, [episodeId, fa, user?.id]);
  async function choose(reaction: Reaction) {
    if (!user || busy) return;
    setBusy(true);
    setError("");
    const previous = summary;
    if (summary) {
      const counts = { ...summary.counts };
      if (summary.myReaction)
        counts[summary.myReaction] = Math.max(
          0,
          counts[summary.myReaction] - 1,
        );
      if (summary.myReaction !== reaction) counts[reaction] += 1;
      setSummary({
        counts,
        total: Object.values(counts).reduce((a, b) => a + b, 0),
        myReaction: summary.myReaction === reaction ? null : reaction,
      });
    }
    try {
      const next =
        previous?.myReaction === reaction
          ? await authenticatedRequest<Summary>(
              `/social/episodes/${episodeId}/reaction`,
              { method: "DELETE" },
            )
          : await authenticatedRequest<Summary>(
              `/social/episodes/${episodeId}/reaction`,
              { method: "POST", body: JSON.stringify({ reaction }) },
            );
      setSummary(next);
    } catch (e) {
      if (previous) setSummary(previous);
      setError(
        e instanceof Error
          ? e.message
          : fa
            ? "ثبت واکنش ناموفق بود."
            : "Could not save reaction.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="episode-reactions"
      aria-label={fa ? "واکنش شنوندگان" : "Listener reactions"}
    >
      <div className="episode-reactions__heading">
        <strong>{fa ? "واکنش شنوندگان" : "Listener reactions"}</strong>
        <span>{summary?.total ?? 0}</span>
      </div>
      <div className="episode-reactions__choices">
        {choices.map((choice) => (
          <button
            key={choice.value}
            type="button"
            disabled={!user || busy}
            aria-pressed={summary?.myReaction === choice.value}
            onClick={() => void choose(choice.value)}
            title={
              !user
                ? fa
                  ? "برای واکنش وارد شوید"
                  : "Sign in to react"
                : undefined
            }
          >
            <span aria-hidden="true">{choice.emoji}</span>
            <span>{fa ? choice.fa : choice.en}</span>
            <b>{summary?.counts[choice.value] ?? 0}</b>
          </button>
        ))}
      </div>
      {!user && (
        <small>
          {fa
            ? "برای ثبت واکنش وارد حساب خود شوید."
            : "Sign in to leave a reaction."}
        </small>
      )}
      {error && <small role="status">{error}</small>}
    </section>
  );
}
