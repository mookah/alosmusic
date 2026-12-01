export const REVIEW_ROLES = ["listener", "artist", "ministry"] as const;
export type ReviewRole = (typeof REVIEW_ROLES)[number];

export const ROLE_LABELS: Record<ReviewRole, string> = {
  listener: "Listener",
  artist: "Gospel Artist",
  ministry: "Choir / Ministry",
};

export const RATING_LABELS: Record<number, string> = {
  1: "Needs improvement",
  2: "Fair",
  3: "Good",
  4: "Great experience",
  5: "Uplifting & Amazing!",
};

export type SiteReviewItem = {
  id: string;
  displayName: string;
  role: ReviewRole;
  country: string;
  rating: number;
  comment: string;
  status: "published" | "hidden";
  createdAt: string | null;
  updatedAt: string | null;
};

export type SiteReviewSummary = {
  averageRating: number;
  totalCount: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
};

const LINK_SPAM_RE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|xyz|ru|cn|info)\b)/i;

export function isReviewRole(value: unknown): value is ReviewRole {
  return (
    typeof value === "string" &&
    (REVIEW_ROLES as readonly string[]).includes(value)
  );
}

export function validateReviewInput(input: {
  rating: unknown;
  role?: unknown;
  displayName?: unknown;
  country?: unknown;
  comment?: unknown;
}) {
  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false as const, error: "Please choose a rating from 1 to 5 stars." };
  }

  const role: ReviewRole = isReviewRole(input.role) ? input.role : "listener";

  const displayName = String(input.displayName || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  if (displayName.length < 2) {
    return {
      ok: false as const,
      error: "Please enter a display name (at least 2 characters).",
    };
  }
  if (LINK_SPAM_RE.test(displayName)) {
    return {
      ok: false as const,
      error: "Links are not allowed in display names.",
    };
  }

  const country = String(input.country || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 48);

  const comment = String(input.comment || "")
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, 500);
  if (comment && LINK_SPAM_RE.test(comment)) {
    return {
      ok: false as const,
      error: "External links are not allowed inside site reviews.",
    };
  }

  return {
    ok: true as const,
    data: { rating, role, displayName, country, comment },
  };
}

export function summarizeReviews(
  reviews: Array<{ rating: number; status?: string }>,
): SiteReviewSummary {
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0,
  };
  let sum = 0;
  let totalCount = 0;

  for (const item of reviews) {
    if (item.status && item.status !== "published") continue;
    const score = Number(item.rating);
    if (!Number.isInteger(score) || score < 1 || score > 5) continue;
    distribution[score as 1 | 2 | 3 | 4 | 5] += 1;
    sum += score;
    totalCount += 1;
  }

  const averageRating =
    totalCount > 0 ? Math.round((sum / totalCount) * 10) / 10 : 0;

  return { averageRating, totalCount, distribution };
}
