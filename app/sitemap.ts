import type { MetadataRoute } from "next";
import {
  getPublishedSongsForServer,
  getSiteUrl,
  songDateSeconds,
} from "@/lib/seo";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${siteUrl}/browse`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/charts`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/trending`, lastModified: now, changeFrequency: "daily", priority: 0.85 },
    { url: `${siteUrl}/artists`, lastModified: now, changeFrequency: "daily", priority: 0.85 },
    { url: `${siteUrl}/playlists`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${siteUrl}/reviews`, lastModified: now, changeFrequency: "daily", priority: 0.85 },
    { url: `${siteUrl}/monetize`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${siteUrl}/upload`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${siteUrl}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${siteUrl}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${siteUrl}/copyright`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  const songs = await getPublishedSongsForServer(500);
  const artistIds = new Set<string>();

  const songRoutes: MetadataRoute.Sitemap = songs.map((song) => {
    if (song.uid) artistIds.add(song.uid);
    const updatedSeconds =
      songDateSeconds(song.publishedAt) || songDateSeconds(song.createdAt) || 0;
    return {
      url: `${siteUrl}/song/${encodeURIComponent(song.id)}`,
      lastModified: updatedSeconds ? new Date(updatedSeconds * 1000) : now,
      changeFrequency: "weekly",
      priority: 0.8,
    };
  });

  const artistRoutes: MetadataRoute.Sitemap = [...artistIds].map((uid) => ({
    url: `${siteUrl}/artist/${encodeURIComponent(uid)}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.75,
  }));

  return [...staticRoutes, ...songRoutes, ...artistRoutes];
}
