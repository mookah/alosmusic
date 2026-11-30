import type { Metadata } from "next";
import ArtistProfileClient from "./ArtistProfileClient";
import {
  absoluteImageUrl,
  artistJsonLd,
  getArtistByIdForServer,
  getSiteUrl,
  SITE_NAME,
} from "@/lib/seo";

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { artist, songs } = await getArtistByIdForServer(id);
  const siteUrl = getSiteUrl();

  if (!artist) {
    return {
      title: "Artist Profile",
      description: `Discover African gospel artists and stream their latest worship songs on ${SITE_NAME}.`,
    };
  }

  const displayName =
    artist.stageName || artist.name || artist.fullName || "Gospel Artist";
  const description =
    artist.bio ||
    `Listen to ${songs.length ? `${songs.length} gospel releases` : "gospel music"} by ${displayName}${artist.location ? ` from ${artist.location}` : ""} on ${SITE_NAME}.`;
  const image = absoluteImageUrl(artist.photoURL || artist.coverURL);
  const canonical = `${siteUrl}/artist/${encodeURIComponent(id)}`;

  return {
    title: `${displayName} — Gospel Songs & Profile`,
    description,
    alternates: { canonical },
    openGraph: {
      type: "profile",
      url: canonical,
      title: `${displayName} | ${SITE_NAME}`,
      description,
      siteName: SITE_NAME,
      images: [{ url: image, width: 600, height: 600, alt: displayName }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${displayName} | ${SITE_NAME}`,
      description,
      images: [image],
    },
  };
}

export default async function ArtistPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { artist, songs } = await getArtistByIdForServer(id);
  const schema = artist ? artistJsonLd(artist, songs) : null;

  return (
    <>
      {schema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      )}
      <ArtistProfileClient initialArtist={artist} initialSongs={songs} />
    </>
  );
}
