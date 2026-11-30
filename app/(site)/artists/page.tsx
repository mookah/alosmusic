"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SiteShell from "@/components/Site/SiteShell";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { publishable } from "@/lib/content-policy";

type Artist = {
  uid: string;
  stageName?: string;
  fullName?: string;
  genre?: string;
  photoURL?: string;
  bio?: string;
};

export default function ArtistsPage() {
  const [artists, setArtists] = useState<Artist[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    async function loadArtists() {
      const byUid = new Map<string, Artist>();
      try {
        const q = query(
          collection(db, "artists"),
          orderBy("stageName"),
          limit(100),
        );
        const snap = await getDocs(q);
        for (const docSnap of snap.docs) {
          const data = docSnap.data() as Omit<Artist, "uid">;
          byUid.set(docSnap.id, { uid: docSnap.id, ...data });
        }
      } catch (error) {
        console.warn("Artists collection unavailable, deriving from songs:", error);
      }

      // Supplement or gracefully fall back from published songs so /artists
      // always works even before every artist creates a profile or rules deploy.
      try {
        const songsSnap = await getDocs(
          query(collection(db, "songs"), orderBy("createdAt", "desc"), limit(200)),
        );
        for (const docSnap of songsSnap.docs) {
          const song = docSnap.data();
          if (!publishable(song)) continue;
          const uid = String(song.uid || song.artistId || "").trim();
          const stageName = String(song.artist || "").trim();
          if (!uid || !stageName) continue;
          if (!byUid.has(uid)) {
            byUid.set(uid, {
              uid,
              stageName,
              genre: String(song.genre || "Gospel"),
              photoURL: String(song.coverURL || song.coverUrl || ""),
              bio: song.country ? `Gospel artist from ${song.country}` : "",
            });
          }
        }
      } catch (error) {
        console.error("Failed to load artists from catalog:", error);
      } finally {
        setArtists(
          [...byUid.values()].sort((a, b) =>
            (a.stageName || a.fullName || "").localeCompare(
              b.stageName || b.fullName || "",
            ),
          ),
        );
        setLoading(false);
      }
    }

    loadArtists();
  }, []);

  const filteredArtists = useMemo(() => {
    const q = search.trim().toLowerCase();

    if (!q) return artists;

    return artists.filter((artist) => {
      const name = artist.stageName || artist.fullName || "";
      const genre = artist.genre || "";

      return (
        name.toLowerCase().includes(q) ||
        genre.toLowerCase().includes(q)
      );
    });
  }, [artists, search]);

  return (
    <SiteShell title="Artists">
      <div className="space-y-8 pb-24">

        {/* HERO */}
        <section className="relative overflow-hidden rounded-[30px] border border-white/10 bg-[#101010]">
          {/* Ambient glow */}
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-400/10 blur-[100px]" />

          <div className="relative flex flex-col gap-6 p-6 md:p-9 lg:flex-row lg:items-end lg:justify-between">

            <div className="max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-300/15 bg-emerald-300/10 px-3 py-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />

                <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-emerald-200">
                  ALOSMusic Artists
                </span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-white md:text-5xl">
                Discover artists
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-6 text-white/55 md:text-base">
                Explore artists, discover new voices, and listen to music from
                creators on ALOSMusic.
              </p>
            </div>

            {/* SEARCH */}
            <div className="w-full lg:max-w-sm">
              <div className="relative">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/35"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>

                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search artists or genre..."
                  className="
                    w-full
                    rounded-full
                    border border-white/10
                    bg-black/60
                    py-3.5
                    pl-12
                    pr-5
                    text-sm
                    text-white
                    outline-none
                    transition
                    placeholder:text-white/30
                    hover:border-white/20
                    focus:border-emerald-300/40
                    focus:bg-black
                    focus:ring-4
                    focus:ring-emerald-300/5
                  "
                />
              </div>
            </div>
          </div>
        </section>

        {/* SECTION HEADING */}
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-white md:text-2xl">
              Artists
            </h2>

            <p className="mt-1 text-sm text-white/45">
              {loading
                ? "Loading artists..."
                : `${filteredArtists.length} ${
                    filteredArtists.length === 1 ? "artist" : "artists"
                  }`}
            </p>
          </div>

          {search && (
            <button
              onClick={() => setSearch("")}
              className="text-xs font-medium text-emerald-300 transition hover:text-emerald-200"
            >
              Clear search
            </button>
          )}
        </div>

        {/* CONTENT */}
        <section>
          {loading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {Array.from({ length: 10 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-[24px] bg-[#151515] p-3"
                >
                  <div className="aspect-square animate-pulse rounded-[20px] bg-white/[0.05]" />

                  <div className="space-y-2 px-1 pb-2 pt-4">
                    <div className="h-4 w-2/3 animate-pulse rounded-full bg-white/10" />
                    <div className="h-3 w-1/3 animate-pulse rounded-full bg-white/[0.06]" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredArtists.length === 0 ? (
            <div className="flex min-h-[340px] flex-col items-center justify-center rounded-[28px] border border-white/10 bg-[#111111] px-6 text-center">

              <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-white/[0.05]">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  className="h-8 w-8 text-white/40"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c.7-4.5 3.4-7 8-7s7.3 2.5 8 7" />
                </svg>
              </div>

              <h2 className="text-xl font-semibold text-white">
                No artists found
              </h2>

              <p className="mt-2 max-w-md text-sm leading-6 text-white/45">
                We could not find an artist matching your search.
              </p>

              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="
                    mt-6
                    rounded-full
                    bg-emerald-300
                    px-5
                    py-2.5
                    text-sm
                    font-semibold
                    text-black
                    transition
                    hover:bg-emerald-200
                    active:scale-[0.98]
                  "
                >
                  View all artists
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">

              {filteredArtists.map((artist) => {
                const displayName =
                  artist.stageName ||
                  artist.fullName ||
                  "Unnamed Artist";

                return (
                  <Link
                    key={artist.uid}
                    href={`/artist/${artist.uid}`}
                    className="
                      group
                      rounded-[24px]
                      bg-[#151515]
                      p-3
                      transition-all
                      duration-300
                      hover:bg-[#202020]
                    "
                  >
                    {/* PHOTO */}
                    <div className="relative aspect-square overflow-hidden rounded-[20px] bg-[#222]">

                      {artist.photoURL ? (
                        <img
                          src={artist.photoURL}
                          alt={displayName}
                          className="
                            h-full
                            w-full
                            object-cover
                            transition-transform
                            duration-500
                            group-hover:scale-[1.04]
                          "
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1e1e1e] to-[#111]">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            className="h-16 w-16 text-white/15"
                          >
                            <circle cx="12" cy="8" r="4" />
                            <path d="M4 21c.7-4.5 3.4-7 8-7s7.3 2.5 8 7" />
                          </svg>
                        </div>
                      )}

                      {/* subtle image overlay */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-0 transition group-hover:opacity-100" />

                      {/* PLAY BUTTON */}
                      <div
                        className="
                          absolute
                          bottom-3
                          right-3
                          flex
                          h-12
                          w-12
                          translate-y-2
                          items-center
                          justify-center
                          rounded-full
                          bg-emerald-300
                          text-black
                          opacity-0
                          shadow-xl
                          shadow-black/30
                          transition-all
                          duration-300
                          group-hover:translate-y-0
                          group-hover:opacity-100
                        "
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="currentColor"
                          className="ml-0.5 h-5 w-5"
                        >
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </div>
                    </div>

                    {/* DETAILS */}
                    <div className="px-1 pb-2 pt-4">
                      <h3 className="truncate text-sm font-semibold text-white md:text-base">
                        {displayName}
                      </h3>

                      <p className="mt-1 truncate text-xs text-white/45">
                        {artist.genre || "Artist"}
                      </p>

                      {artist.bio?.trim() && (
                        <p className="mt-3 line-clamp-2 text-xs leading-5 text-white/35">
                          {artist.bio}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </SiteShell>
  );
}