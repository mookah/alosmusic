import MusicBrowser from "@/components/MusicBrowser";
import { getPublishedSongsForServer } from "@/lib/seo";

export const revalidate = 60;

export default async function HomePage() {
  const initialSongs = await getPublishedSongsForServer(120);
  return <MusicBrowser home initialSongs={initialSongs} />;
}
