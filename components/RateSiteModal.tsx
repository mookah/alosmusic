"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import { CheckCircle2, Loader2, Sparkles, Star, X } from "lucide-react";
import { auth } from "@/lib/firebase-client";
import {
  RATING_LABELS,
  REVIEW_ROLES,
  ROLE_LABELS,
  type ReviewRole,
  type SiteReviewItem,
  type SiteReviewSummary,
} from "@/lib/reviews";

type RateSiteModalProps = {
  open: boolean;
  onClose: () => void;
  initialReview?: SiteReviewItem | null;
  onSaved?: (payload: {
    myReview: SiteReviewItem;
    summary: SiteReviewSummary;
    reviews: SiteReviewItem[];
  }) => void;
};

export default function RateSiteModal({
  open,
  onClose,
  initialReview,
  onSaved,
}: RateSiteModalProps) {
  const [user, setUser] = useState<User | null>(null);
  const [rating, setRating] = useState(5);
  const [hovered, setHovered] = useState(0);
  const [role, setRole] = useState<ReviewRole>("listener");
  const [displayName, setDisplayName] = useState("");
  const [country, setCountry] = useState("");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loadingOwn, setLoadingOwn] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u && !displayName) {
        setDisplayName(
          u.displayName || (u.email ? u.email.split("@")[0] : "") || "",
        );
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!open) return;
    setError("");
    setSuccessMsg("");

    if (initialReview) {
      setRating(initialReview.rating);
      setRole(initialReview.role);
      setDisplayName(initialReview.displayName);
      setCountry(initialReview.country);
      setComment(initialReview.comment);
      return;
    }

    if (!user) return;
    let active = true;
    setLoadingOwn(true);
    user
      .getIdToken()
      .then((token) =>
        fetch("/api/reviews", {
          headers: { Authorization: `Bearer ${token}` },
        }),
      )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.myReview) return;
        const own = data.myReview as SiteReviewItem;
        setRating(own.rating);
        setRole(own.role);
        setDisplayName(own.displayName);
        setCountry(own.country);
        setComment(own.comment);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingOwn(false);
      });

    return () => {
      active = false;
    };
  }, [open, initialReview, user]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const activeStars = hovered || rating;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      setError("Please sign in to submit your rating.");
      return;
    }
    setSubmitting(true);
    setError("");
    setSuccessMsg("");

    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          rating,
          role,
          displayName,
          country,
          comment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save your rating.");
        return;
      }

      setSuccessMsg(
        data.updated
          ? "Thank you! Your ALOSMusic rating has been updated."
          : "Thank you for rating ALOSMusic! Your review is now live.",
      );
      if (onSaved && data.myReview && data.summary) {
        onSaved({
          myReview: data.myReview,
          summary: data.summary,
          reviews: data.reviews || [],
        });
      }
      window.dispatchEvent(
        new CustomEvent("alos-reviews-updated", { detail: data.summary }),
      );
    } catch {
      setError("Network error while saving your review. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rate-site-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-[28px] border border-white/15 bg-[#1b1124] p-6 text-white shadow-[0_30px_90px_rgba(0,0,0,0.65)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close rating modal"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          <X size={16} />
        </button>

        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#60e1c1]">
          <Sparkles size={13} />
          Community Rating
        </div>
        <h2 id="rate-site-title" className="mt-1.5 text-2xl font-black">
          Rate ALOSMusic
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-white/65">
          Share your honest experience streaming or uploading gospel music. One
          verified rating per account keeps our community score authentic.
        </p>

        {!user ? (
          <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-center">
            <div className="mx-auto flex w-fit items-center gap-1 text-amber-400">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star key={s} size={22} className="fill-amber-400" />
              ))}
            </div>
            <p className="mt-3 text-sm font-semibold text-white">
              Sign in to leave a verified rating
            </p>
            <p className="mt-1 text-xs text-white/60">
              Signing in prevents spam and lets you update your rating anytime.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2.5">
              <Link
                href="/auth"
                onClick={onClose}
                className="inline-flex items-center justify-center rounded-xl bg-[#60e1c1] px-5 py-2.5 text-xs font-bold text-[#081b15] transition hover:bg-[#80f0d5]"
              >
                Sign in / Join Free →
              </Link>
              <Link
                href="/reviews"
                onClick={onClose}
                className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"
              >
                Read Community Reviews
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* STAR PICKER */}
            <div className="rounded-2xl border border-white/10 bg-black/25 p-4 text-center">
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => {
                  const filled = star <= activeStars;
                  return (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHovered(star)}
                      onMouseLeave={() => setHovered(0)}
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} out of 5 stars`}
                      className="rounded-xl p-1.5 transition hover:scale-110 focus:outline-none focus:ring-2 focus:ring-[#60e1c1]/60"
                    >
                      <Star
                        size={32}
                        className={
                          filled
                            ? "fill-amber-400 text-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.45)]"
                            : "text-white/25"
                        }
                      />
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 text-xs font-bold text-amber-300">
                {activeStars}.0 / 5 — {RATING_LABELS[activeStars]}
              </div>
            </div>

            {/* ROLE */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-[0.16em] text-white/50">
                I use ALOSMusic as a
              </label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {REVIEW_ROLES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setRole(item)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      role === item
                        ? "border-[#60e1c1] bg-[#60e1c1]/15 text-[#60e1c1]"
                        : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                    }`}
                  >
                    {ROLE_LABELS[item]}
                  </button>
                ))}
              </div>
            </div>

            {/* NAME + COUNTRY */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.16em] text-white/50">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name or ministry"
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#60e1c1]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.16em] text-white/50">
                  Country (Optional)
                </label>
                <input
                  type="text"
                  maxLength={48}
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="e.g. Zambia, Kenya, Nigeria"
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#60e1c1]"
                />
              </div>
            </div>

            {/* COMMENT */}
            <div>
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/50">
                  Review (Optional)
                </label>
                <span className="text-[11px] tabular-nums text-white/40">
                  {comment.length}/500
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={500}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="What do you love about ALOSMusic or what can we improve?"
                className="mt-1.5 w-full resize-none rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#60e1c1]"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-100">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-100">
                <CheckCircle2 size={15} className="shrink-0 text-[#60e1c1]" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <Link
                href="/reviews"
                onClick={onClose}
                className="text-xs font-semibold text-white/60 underline-offset-4 hover:text-[#60e1c1] hover:underline"
              >
                View all reviews →
              </Link>
              <button
                type="submit"
                disabled={submitting || loadingOwn}
                className="inline-flex items-center gap-2 rounded-xl bg-[#60e1c1] px-5 py-2.5 text-sm font-bold text-[#081b15] transition hover:bg-[#80f0d5] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Submit Rating"
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
