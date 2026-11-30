import type { Metadata } from "next";
import SongDetailClient from "./SongDetailClient";
import {
  absoluteImageUrl,
  getPublishedSongsForServer,
  getSiteUrl,
  getSongByIdForServer,
  SITE_NAME,
  songJsonLd,
} from "@/lib/seo";

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const song = await getSongByIdForServer(id);
  const siteUrl = getSiteUrl();

  if (!song) {
    return {
      title: "Song",
      description: `Listen to uplifting African gospel music on ${SITE_NAME}.`,
    };
  }

  const title = `${song.title} by ${song.artist}`;
  const description = `Stream "${song.title}" by ${song.artist} (${song.genre || "Gospel"}${song.country ? ` • ${song.country}` : ""}) on ${SITE_NAME}. Listen free, read lyrics, and support the artist via Card or Mobile Money.`;
  const image = absoluteImageUrl(song.coverURL);
  const canonical = `${siteUrl}/song/${encodeURIComponent(song.id)}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "music.song",
      url: canonical,
      title: `${title} | ${SITE_NAME}`,
      description,
      siteName: SITE_NAME,
      images: [{ url: image, width: 600, height: 600, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [image],
    },
  };
}

export default async function SongPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [song, catalog] = await Promise.all([
    getSongByIdForServer(id),
    getPublishedSongsForServer(24),
  ]);

  const related = catalog.filter((item) => item.id !== id).slice(0, 8);
  const schema = song ? songJsonLd(song) : null;

  return (
    <>
      {schema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      )}
      <SongDetailClient
        songId={id}
        initialSong={song}
        relatedSongs={related}
      />
    </>
  );
}
