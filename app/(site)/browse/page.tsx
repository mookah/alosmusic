import type { Metadata } from "next";
import MusicBrowser from "@/components/MusicBrowser";
import { getPublishedSongsForServer } from "@/lib/seo";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Browse African Gospel Music",
  description:
    "Explore the latest gospel, worship, praise, Afro gospel, choir, and acoustic songs from independent African artists on ALOSMusic.",
  alternates: { canonical: "/browse" },
};

export default async function BrowsePage() {
  const initialSongs = await getPublishedSongsForServer(120);
  return <MusicBrowser initialSongs={initialSongs} />;
}
