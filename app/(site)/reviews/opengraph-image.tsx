import { ImageResponse } from "next/og";
import { getSiteReviewsSnapshot } from "@/lib/reviews-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const alt = "ALOSMusic Community Ratings & Reviews";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const { summary } = await getSiteReviewsSnapshot();
  const hasRatings = summary.totalCount > 0;
  const filledStars = hasRatings ? Math.max(1, Math.round(summary.averageRating)) : 5;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 68px",
          background:
            "linear-gradient(135deg, #160c21 0%, #241335 45%, #0d2320 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top brand bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                fontSize: 34,
                fontWeight: 900,
                letterSpacing: "0.18em",
                color: "#ffffff",
              }}
            >
              ALOSMUSIC
            </div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 600,
                color: "#60e1c1",
                marginTop: 4,
              }}
            >
              Africa&apos;s Gospel Sound
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              borderRadius: 999,
              border: "1px solid rgba(96,225,193,0.45)",
              background: "rgba(96,225,193,0.14)",
              padding: "10px 22px",
              fontSize: 18,
              fontWeight: 700,
              color: "#60e1c1",
            }}
          >
            Verified Community Reviews
          </div>
        </div>

        {/* Center score hero */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
            }}
          >
            {[1, 2, 3, 4, 5].map((star) => (
              <svg
                key={star}
                width="54"
                height="54"
                viewBox="0 0 24 24"
                fill={star <= filledStars ? "#fbbf24" : "rgba(255,255,255,0.2)"}
              >
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              marginTop: 18,
              gap: 20,
            }}
          >
            <div
              style={{
                fontSize: 82,
                fontWeight: 900,
                color: "#ffffff",
                lineHeight: 1,
              }}
            >
              {hasRatings ? `${summary.averageRating.toFixed(1)} / 5` : "Rate Us"}
            </div>
            <div
              style={{
                fontSize: 28,
                fontWeight: 700,
                color: "rgba(255,255,255,0.75)",
              }}
            >
              {hasRatings
                ? `Based on ${summary.totalCount} verified ${summary.totalCount === 1 ? "rating" : "ratings"}`
                : "Share your gospel streaming experience"}
            </div>
          </div>

          <div
            style={{
              fontSize: 24,
              color: "rgba(255,255,255,0.72)",
              marginTop: 18,
              maxWidth: 920,
              lineHeight: 1.4,
            }}
          >
            Trusted by gospel listeners, independent artists, and choirs across
            Africa. Stream uplifting worship or leave your own 5-star review.
          </div>
        </div>

        {/* Footer URL */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.14)",
            paddingTop: 22,
          }}
        >
          <div style={{ fontSize: 22, fontWeight: 700, color: "#60e1c1" }}>
            www.alosmusic.com/reviews
          </div>
          <div style={{ fontSize: 18, color: "rgba(255,255,255,0.6)" }}>
            1 verified rating per account · Anti-spam protected
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
