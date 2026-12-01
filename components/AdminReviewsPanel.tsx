"use client";

import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { Eye, EyeOff, Loader2, Star, Trash2 } from "lucide-react";
import {
  ROLE_LABELS,
  type SiteReviewItem,
  type SiteReviewSummary,
} from "@/lib/reviews";

export default function AdminReviewsPanel({ user }: { user: User | null }) {
  const [summary, setSummary] = useState<SiteReviewSummary | null>(null);
  const [reviews, setReviews] = useState<SiteReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");

  async function loadReviews(currentUser: User) {
    setLoading(true);
    try {
      const token = await currentUser.getIdToken();
      const res = await fetch("/api/reviews?includeHidden=1", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setSummary(data.summary || null);
      setReviews(Array.isArray(data.reviews) ? data.reviews : []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!user) return;
    void loadReviews(user);
  }, [user]);

  async function handleAction(
    uid: string,
    payload: { status?: "published" | "hidden"; action?: "delete" },
  ) {
    if (!user) return;
    setBusyId(uid);
    setMessage("");
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/reviews", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ uid, ...payload }),
      });
      if (res.ok) {
        setMessage(
          payload.action === "delete"
            ? "Review deleted."
            : payload.status === "hidden"
              ? "Review hidden from public page."
              : "Review restored publicly.",
        );
        await loadReviews(user);
      }
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="rounded-[26px] border border-white/10 bg-white/[0.03] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
            <Star size={14} className="fill-amber-400 text-amber-400" />
            Community Feedback
          </div>
          <h2 className="mt-1 text-xl font-bold text-white">
            Site Ratings &amp; Reviews Moderation
          </h2>
        </div>

        {summary && (
          <div className="flex items-center gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-2 text-xs font-bold text-amber-200">
            <span>
              Average:{" "}
              {summary.totalCount > 0 ? `${summary.averageRating.toFixed(1)} ★` : "—"}
            </span>
            <span className="text-white/40">|</span>
            <span>{summary.totalCount} published</span>
          </div>
        )}
      </div>

      {message && (
        <div className="mt-3 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
          {message}
        </div>
      )}

      {loading ? (
        <div className="mt-5 flex items-center gap-2 text-xs text-white/55">
          <Loader2 size={14} className="animate-spin" />
          Loading site ratings...
        </div>
      ) : reviews.length === 0 ? (
        <p className="mt-4 text-xs text-white/55">
          No site ratings submitted yet. Listeners can rate ALOSMusic from the
          footer or /reviews page.
        </p>
      ) : (
        <div className="mt-4 space-y-2.5">
          {reviews.map((item) => (
            <div
              key={item.id}
              className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                item.status === "hidden"
                  ? "border-amber-400/25 bg-amber-500/[0.05] opacity-75"
                  : "border-white/10 bg-black/25"
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-white">{item.displayName}</span>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-white/75">
                    {ROLE_LABELS[item.role]}
                  </span>
                  {item.country && (
                    <span className="text-white/50">{item.country}</span>
                  )}
                  <span className="font-bold text-amber-300">
                    {item.rating}.0 ★
                  </span>
                  {item.status === "hidden" && (
                    <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                      Hidden
                    </span>
                  )}
                </div>
                {item.comment && (
                  <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                    {item.comment}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() =>
                    void handleAction(item.id, {
                      status: item.status === "hidden" ? "published" : "hidden",
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/80 transition hover:bg-white/10 disabled:opacity-50"
                >
                  {item.status === "hidden" ? (
                    <>
                      <Eye size={13} />
                      Restore
                    </>
                  ) : (
                    <>
                      <EyeOff size={13} />
                      Hide
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void handleAction(item.id, { action: "delete" })}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
                >
                  <Trash2 size={13} />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
