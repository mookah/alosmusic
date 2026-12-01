import type { Metadata } from "next";
import SiteShell from "@/components/Site/SiteShell";
import SiteReviewsClient from "@/components/SiteReviewsClient";
import { getSiteReviewsSnapshot } from "@/lib/reviews-server";
import { getSiteUrl } from "@/lib/seo";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Community Reviews & Ratings | ALOSMusic",
  description:
    "Read verified ratings and reviews from gospel music listeners, artists, and choirs across Africa on ALOSMusic, or share your own 5-star review.",
  alternates: { canonical: "/reviews" },
};

export default async function ReviewsPage() {
  const { summary, reviews } = await getSiteReviewsSnapshot();
  const siteUrl = getSiteUrl();

  const jsonLd =
    summary.totalCount > 0
      ? {
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "ALOSMusic",
          url: siteUrl,
          applicationCategory: "MusicApplication",
          operatingSystem: "Web, Android, iOS",
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: summary.averageRating,
            bestRating: 5,
            worstRating: 1,
            ratingCount: summary.totalCount,
          },
        }
      : null;

  return (
    <SiteShell title="Community Reviews & Ratings" showTitle={false}>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <SiteReviewsClient initialSummary={summary} initialReviews={reviews} />
    </SiteShell>
  );
}
