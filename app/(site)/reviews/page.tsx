import type { Metadata } from "next";
import SiteShell from "@/components/Site/SiteShell";
import SiteReviewsClient from "@/components/SiteReviewsClient";
import { getSiteReviewsSnapshot } from "@/lib/reviews-server";
import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { summary } = await getSiteReviewsSnapshot();
  const siteUrl = getSiteUrl();
  const hasRatings = summary.totalCount > 0;
  const ratingWord = summary.totalCount === 1 ? "Review" : "Reviews";

  const title = hasRatings
    ? `Rated ${summary.averageRating.toFixed(1)}★ (${summary.totalCount} ${ratingWord}) — Community Reviews`
    : "Community Reviews & Ratings";

  const description = hasRatings
    ? `Gospel listeners and artists across Africa rate ALOSMusic ${summary.averageRating.toFixed(1)} out of 5 stars (${summary.totalCount} verified ${ratingWord.toLowerCase()}). Read real reviews or leave your own 5-star rating!`
    : "Read verified ratings and reviews from gospel music listeners, artists, and choirs across Africa on ALOSMusic, or share your own 5-star review.";

  return {
    title,
    description,
    alternates: { canonical: "/reviews" },
    openGraph: {
      type: "website",
      url: `${siteUrl}/reviews`,
      siteName: "ALOSMusic",
      title: `${title} | ALOSMusic`,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ALOSMusic`,
      description,
    },
  };
}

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
