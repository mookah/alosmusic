"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import RateSiteModal from "./RateSiteModal";
import type { SiteReviewSummary } from "@/lib/reviews";

export default function SiteRatingBadge({
  compact = false,
}: {
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState<SiteReviewSummary | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/reviews")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.summary) setSummary(data.summary);
      })
      .catch(() => {});

    const onUpdated = (event: Event) => {
      const detail = (event as CustomEvent<SiteReviewSummary>).detail;
      if (detail && typeof detail.totalCount === "number") {
        setSummary(detail);
      }
    };
    window.addEventListener("alos-reviews-updated", onUpdated);
    return () => {
      active = false;
      window.removeEventListener("alos-reviews-updated", onUpdated);
    };
  }, []);

  const hasRatings = Boolean(summary && summary.totalCount > 0);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          compact
            ? "inline-flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-400/20"
            : "inline-flex items-center gap-2 rounded-xl border border-amber-400/30 bg-gradient-to-r from-amber-400/15 to-[#60e1c1]/10 px-4 py-2 text-xs font-bold text-white transition hover:border-amber-300/50 hover:from-amber-400/25"
        }
      >
        <Star size={14} className="fill-amber-400 text-amber-400" />
        {hasRatings ? (
          <span>
            {summary!.averageRating.toFixed(1)} · {summary!.totalCount}{" "}
            {summary!.totalCount === 1 ? "rating" : "ratings"} · Rate Us
          </span>
        ) : (
          <span>Rate ALOSMusic</span>
        )}
      </button>

      <RateSiteModal
        open={open}
        onClose={() => setOpen(false)}
        onSaved={({ summary: nextSummary }) => setSummary(nextSummary)}
      />
    </>
  );
}
