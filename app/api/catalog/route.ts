import { NextRequest, NextResponse } from "next/server";
import { getPublishedSongsForServer } from "@/lib/seo";
import { playCount } from "@/lib/content-policy";

export const revalidate = 60;

export async function GET(request: NextRequest) {
  try {
    const limitParam = Number(request.nextUrl.searchParams.get("limit") || 100);
    const limitCount = Math.min(200, Math.max(10, Number.isFinite(limitParam) ? limitParam : 100));
    const genreFilter = (request.nextUrl.searchParams.get("genre") || "").trim().toLowerCase();
    const queryTerm = (request.nextUrl.searchParams.get("q") || "").trim().toLowerCase();

    const allSongs = await getPublishedSongsForServer(limitCount);
    const filtered = allSongs.filter((song) => {
      if (genreFilter && genreFilter !== "all" && (song.genre || "").toLowerCase() !== genreFilter) {
        return false;
      }
      if (
        queryTerm &&
        !`${song.title} ${song.artist} ${song.genre || ""} ${song.country || ""}`
          .toLowerCase()
          .includes(queryTerm)
      ) {
        return false;
      }
      return true;
    });

    const trending = [...allSongs]
      .sort((a, b) => playCount(b) - playCount(a))
      .slice(0, 30);

    const artistMap = new Map<
      string,
      { id: string; name: string; genre: string; coverURL: string; plays: number; songs: number }
    >();
    for (const song of allSongs) {
      const id = song.uid || song.artist;
      const current = artistMap.get(id) || {
        id,
        name: song.artist,
        genre: song.genre || "Gospel",
        coverURL: song.coverURL || "/default-cover.jpg",
        plays: 0,
        songs: 0,
      };
      current.plays += playCount(song);
      current.songs += 1;
      artistMap.set(id, current);
    }

    const artists = [...artistMap.values()].sort((a, b) => b.plays - a.plays);

    return NextResponse.json(
      {
        songs: filtered,
        trending,
        artists,
        updatedAt: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
          "Access-Control-Allow-Origin": "*",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { error: "Catalog temporarily unavailable" },
      { status: 503 },
    );
  }
}
