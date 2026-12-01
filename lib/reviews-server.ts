import { services } from "./server-services";
import {
  isReviewRole,
  summarizeReviews,
  type SiteReviewItem,
  type SiteReviewSummary,
} from "./reviews";

function toIso(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === "object" && value !== null && "toDate" in value) {
    const fn = (value as { toDate?: () => Date }).toDate;
    if (typeof fn === "function") return fn().toISOString();
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  return null;
}

export function mapReviewDoc(
  id: string,
  data: Record<string, unknown>,
): SiteReviewItem {
  return {
    id,
    displayName: String(data.displayName || "ALOSMusic Listener"),
    role: isReviewRole(data.role) ? data.role : "listener",
    country: String(data.country || ""),
    rating: Number(data.rating) || 5,
    comment: String(data.comment || ""),
    status: data.status === "hidden" ? "hidden" : "published",
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export async function getSiteReviewsSnapshot(options?: {
  includeHidden?: boolean;
  maxDocs?: number;
}): Promise<{
  summary: SiteReviewSummary;
  reviews: SiteReviewItem[];
  allReviews: SiteReviewItem[];
}> {
  try {
    const { db } = services();
    const snap = await db
      .collection("siteReviews")
      .orderBy("updatedAt", "desc")
      .limit(options?.maxDocs || 300)
      .get();

    const allReviews = snap.docs.map((doc) =>
      mapReviewDoc(doc.id, doc.data() as Record<string, unknown>),
    );
    const published = allReviews.filter((r) => r.status === "published");
    const summary = summarizeReviews(published);

    return {
      summary,
      reviews: options?.includeHidden ? allReviews : published,
      allReviews,
    };
  } catch {
    return {
      summary: summarizeReviews([]),
      reviews: [],
      allReviews: [],
    };
  }
}
