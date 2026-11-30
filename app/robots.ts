import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/browse",
          "/charts",
          "/artists",
          "/trending",
          "/playlists",
          "/song/",
          "/artist/",
          "/privacy",
          "/terms",
          "/copyright",
        ],
        disallow: [
          "/api/",
          "/moderation",
          "/dashboard",
          "/purchase",
          "/auth",
          "/profile",
          "/artist/setup",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
