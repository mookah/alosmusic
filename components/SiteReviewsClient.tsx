"use client";

import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  Check,
  Copy,
  Globe2,
  MessageSquareHeart,
  Share2,
  Sparkles,
  Star,
} from "lucide-react";
import { auth } from "@/lib/firebase-client";
import RateSiteModal from "./RateSiteModal";
import {
  REVIEW_ROLES,
  ROLE_LABELS,
  type ReviewRole,
  type SiteReviewItem,
  type SiteReviewSummary,
} from "@/lib/reviews";

function formatReviewDate(iso: string | null) {
  if (!iso) return "Recently";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Recently";
  return d.toLocaleDateString("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function SiteReviewsClient({
  initialSummary,
  initialReviews,
}: {
  initialSummary: SiteReviewSummary;
  initialReviews: SiteReviewItem[];
}) {
  const [user, setUser] = useState<User | null>(null);
  const [summary, setSummary] = useState<SiteReviewSummary>(initialSummary);
  const [reviews, setReviews] = useState<SiteReviewItem[]>(initialReviews);
  const [myReview, setMyReview] = useState<SiteReviewItem | null>(null);
  const [roleFilter, setRoleFilter] = useState<"all" | ReviewRole>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const shareUrl = "https://www.alosmusic.com/reviews";
  const facebookShareHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;

  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  }

  useEffect(() => {
    return onAuthStateChanged(auth, async (current) => {
      setUser(current);
      if (!current) {
        setMyReview(null);
        return;
      }
      try {
        const token = await current.getIdToken();
        const res = await fetch("/api/reviews", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.summary) setSummary(data.summary);
        if (Array.isArray(data.reviews)) setReviews(data.reviews);
        if (data.myReview) setMyReview(data.myReview);
      } catch {
        // Keep initial SSR data
      }
    });
  }, []);

  const filteredReviews = useMemo(() => {
    if (roleFilter === "all") return reviews;
    return reviews.filter((r) => r.role === roleFilter);
  }, [reviews, roleFilter]);

  return (
    <div className="space-y-8">
      {/* HERO RATING SUMMARY */}
      <section className="rounded-[28px] border border-white/10 bg-gradient-to-br from-[#23142e] via-[#171122] to-[#0f1d1b] p-6 sm:p-8">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300">
              <Sparkles size={13} />
              Verified Listener &amp; Artist Ratings
            </div>
            <h1 className="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">
              Community Reviews &amp; Ratings
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/65">
              See what gospel listeners, independent artists, and choirs across
              Africa think of ALOSMusic. Every rating is linked to a verified
              account (1 rating per user) so our score stays genuine.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#60e1c1] px-5 py-3 text-sm font-bold text-[#081b15] shadow-[0_0_24px_rgba(96,225,193,0.28)] transition hover:bg-[#80f0d5]"
              >
                <Star size={16} className="fill-[#081b15]" />
                {myReview ? "Update Your Rating" : "Rate ALOSMusic"}
              </button>

              <a
                href={facebookShareHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/15 px-4 py-3 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25"
              >
                <Share2 size={14} />
                Share on Facebook
              </a>

              <button
                type="button"
                onClick={() => void copyShareLink()}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-semibold text-white/85 transition hover:bg-white/10"
              >
                {copiedLink ? (
                  <>
                    <Check size={14} className="text-[#60e1c1]" />
                    Link Copied!
                  </>
                ) : (
                  <>
                    <Copy size={14} />
                    Copy Share Link
                  </>
                )}
              </button>

              {myReview && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-200">
                  Your rating: {myReview.rating}.0 ★
                </span>
              )}
              {!user && (
                <span className="text-xs text-white/50">
                  Free sign-in required to submit a rating
                </span>
              )}
            </div>
          </div>

          {/* SCORE BREAKDOWN CARD */}
          <div className="rounded-2xl border border-white/10 bg-black/30 p-5">
            <div className="flex flex-wrap items-center gap-5">
              <div className="min-w-[110px] text-center">
                <div className="text-5xl font-black tabular-nums text-white">
                  {summary.totalCount > 0
                    ? summary.averageRating.toFixed(1)
                    : "—"}
                </div>
                <div className="mt-1.5 flex items-center justify-center gap-0.5 text-amber-400">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={15}
                      className={
                        star <= Math.round(summary.averageRating)
                          ? "fill-amber-400 text-amber-400"
                          : "text-white/20"
                      }
                    />
                  ))}
                </div>
                <div className="mt-1 text-[11px] font-semibold text-white/55">
                  {summary.totalCount}{" "}
                  {summary.totalCount === 1 ? "rating" : "ratings"}
                </div>
              </div>

              <div className="flex-1 space-y-2">
                {([5, 4, 3, 2, 1] as const).map((star) => {
                  const count = summary.distribution[star] || 0;
                  const pct =
                    summary.totalCount > 0
                      ? Math.round((count / summary.totalCount) * 100)
                      : 0;
                  return (
                    <div
                      key={star}
                      className="flex items-center gap-2.5 text-xs"
                    >
                      <span className="w-7 shrink-0 font-bold tabular-nums text-white/75">
                        {star} ★
                      </span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-[#60e1c1] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-8 shrink-0 text-right tabular-nums text-white/50">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ROLE FILTERS */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setRoleFilter("all")}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
              roleFilter === "all"
                ? "bg-[#60e1c1] text-[#081b15]"
                : "border border-white/15 bg-white/5 text-white/70 hover:bg-white/10"
            }`}
          >
            All ({reviews.length})
          </button>
          {REVIEW_ROLES.map((r) => {
            const count = reviews.filter((item) => item.role === r).length;
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  roleFilter === r
                    ? "bg-[#60e1c1] text-[#081b15]"
                    : "border border-white/15 bg-white/5 text-white/70 hover:bg-white/10"
                }`}
              >
                {ROLE_LABELS[r]} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* REVIEWS GRID */}
      {filteredReviews.length === 0 ? (
        <div className="rounded-[24px] border border-dashed border-white/15 bg-white/[0.02] p-10 text-center">
          <MessageSquareHeart
            size={36}
            className="mx-auto text-[#60e1c1]/75"
          />
          <h2 className="mt-3 text-lg font-bold text-white">
            Be the first to rate ALOSMusic
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-white/60">
            Your honest star rating and feedback help gospel artists and
            listeners discover ALOSMusic across Africa.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#60e1c1] px-5 py-2.5 text-xs font-bold text-[#081b15] transition hover:bg-[#80f0d5]"
          >
            <Star size={14} className="fill-[#081b15]" />
            Leave First Rating
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredReviews.map((review) => (
            <article
              key={review.id}
              className="flex flex-col justify-between rounded-[22px] border border-white/10 bg-white/[0.03] p-5 transition hover:border-white/20"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-white">
                      {review.displayName}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-white/55">
                      <span className="rounded-full border border-[#60e1c1]/25 bg-[#60e1c1]/10 px-2 py-0.5 font-semibold text-[#60e1c1]">
                        {ROLE_LABELS[review.role]}
                      </span>
                      {review.country && (
                        <span className="inline-flex items-center gap-1">
                          <Globe2 size={11} />
                          {review.country}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5 text-amber-400">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={13}
                        className={
                          star <= review.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-white/20"
                        }
                      />
                    ))}
                  </div>
                </div>

                {review.comment ? (
                  <p className="mt-3.5 text-sm leading-relaxed text-white/80">
                    &ldquo;{review.comment}&rdquo;
                  </p>
                ) : (
                  <p className="mt-3.5 text-xs italic text-white/45">
                    Rated {review.rating} out of 5 stars
                  </p>
                )}
              </div>

              <div className="mt-4 border-t border-white/10 pt-3 text-[11px] text-white/40">
                {formatReviewDate(review.updatedAt || review.createdAt)}
              </div>
            </article>
          ))}
        </div>
      )}

      <RateSiteModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialReview={myReview}
        onSaved={({ myReview: saved, summary: nextSum, reviews: nextList }) => {
          setMyReview(saved);
          setSummary(nextSum);
          setReviews(nextList);
        }}
      />
    </div>
  );
}
