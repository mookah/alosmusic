"use client";

import SongMetrics from "@/components/SongMetrics";
import SongCommerce from "@/components/SongCommerce";
import TipArtistButton from "@/components/TipArtistButton";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import SiteShell from "@/components/Site/SiteShell";
import { db } from "@/lib/firebase";
import { playCount, publishable } from "@/lib/content-policy";
import { normalizeTrack, type MusicTrack } from "@/lib/music-library";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";

type Artist = {
  name?: string;
  stageName?: string;
  fullName?: string;
  genre?: string;
  location?: string;
  bio?: string;
  photoURL?: string;
  coverURL?: string;
  facebook?: string;
  instagram?: string;
  youtube?: string;
  followersCount?: number;
  verified?: boolean;
  isVerified?: boolean;
};

type Song = MusicTrack & {
  uid?: string;
  artistId?: string;
  releaseType?: string;
};

function formatCount(num: number) {
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return `${num}`;
}

function SongMenu({
  songId,
  canDownload,
  onShare,
  onDownload,
}: {
  songId: string;
  canDownload: boolean;
  onShare: () => void;
  onDownload: () => void;
}) {
  return (
    <details className="relative">
      <summary className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-white/80 transition hover:bg-white/[0.10]">
        <span className="text-lg leading-none">⋮</span>
      </summary>

      <div className="absolute right-0 top-12 z-[80] w-44 overflow-hidden rounded-2xl border border-white/10 bg-neutral-950 shadow-[0_24px_60px_rgba(0,0,0,0.55)] backdrop-blur-xl">
        <Link
          href={`/song/${encodeURIComponent(songId)}`}
          className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-white/85 transition hover:bg-white/[0.06]"
        >
          <span>♪</span>
          <span>Song &amp; Lyrics</span>
        </Link>

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onShare();
          }}
          className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-white/85 transition hover:bg-white/[0.06]"
        >
          <span>↗</span>
          <span>Share</span>
        </button>

        {canDownload && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onDownload();
            }}
            className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-white/85 transition hover:bg-white/[0.06]"
          >
            <span>↓</span>
            <span>Download MP3</span>
          </button>
        )}
      </div>
    </details>
  );
}

export default function ArtistProfileClient({
  initialArtist = null,
  initialSongs = [],
}: {
  initialArtist?: Artist | null;
  initialSongs?: Song[];
}) {
  const params = useParams();
  const id = typeof params?.id === "string" ? params.id : "";

  const [artist, setArtist] = useState<Artist | null>(initialArtist);
  const [songs, setSongs] = useState<Song[]>(initialSongs);
  const [loading, setLoading] = useState(!initialArtist && initialSongs.length === 0);
  const [shareText, setShareText] = useState("↗");
  const [activeSongId, setActiveSongId] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    async function loadArtistPage() {
      if (!id) {
        setArtist(null);
        setLoading(false);
        return;
      }

      try {
        let foundArtist: Artist | null = initialArtist;

        try {
          const userRef = doc(db, "artists", id);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            foundArtist = userSnap.data() as Artist;
          }
        } catch {
          /* Gracefully fall back if artists rules are not yet deployed */
        }

        let songsSnap = await getDocs(
          query(collection(db, "songs"), where("uid", "==", id)),
        );

        if (songsSnap.empty) {
          songsSnap = await getDocs(
            query(collection(db, "songs"), where("artistId", "==", id)),
          );
        }

        const songsList = songsSnap.docs
          .filter((d) => publishable(d.data()))
          .map((d) =>
            normalizeTrack({
              id: d.id,
              ...d.data(),
            } as Song),
          ) as Song[];

        if (!foundArtist && songsList.length > 0) {
          const firstSong = songsList[0];
          foundArtist = {
            stageName: firstSong.artist || "Artist",
            genre: firstSong.genre || "Gospel",
            bio: "Gospel artist streaming on ALOSMusic.",
            photoURL: firstSong.coverURL || "",
            coverURL: "",
            followersCount: 0,
          };
        }

        setArtist(foundArtist);
        if (songsList.length > 0 || initialSongs.length === 0) {
          setSongs(songsList);
        }
      } catch (error) {
        console.error("Failed to load artist page:", error);
      } finally {
        setLoading(false);
      }
    }

    void loadArtistPage();
  }, [id, initialArtist, initialSongs.length]);

  useEffect(() => {
    function syncActiveSong() {
      if (typeof window === "undefined") return;
      const current = localStorage.getItem("alosmusic_active_song") || "";
      setActiveSongId(current);
    }
    function syncPlayback(event: Event) {
      setIsPlaying(
        Boolean((event as CustomEvent<{ playing: boolean }>).detail?.playing),
      );
    }

    syncActiveSong();
    window.addEventListener("alos:active-song-changed", syncActiveSong);
    window.addEventListener("alos:playback-state", syncPlayback);
    window.dispatchEvent(
      new CustomEvent("alos:player-control", { detail: { action: "status" } }),
    );

    return () => {
      window.removeEventListener("alos:active-song-changed", syncActiveSong);
      window.removeEventListener("alos:playback-state", syncPlayback);
    };
  }, []);

  const displayName = useMemo(() => {
    if (!artist) return "Artist";
    return artist.stageName || artist.name || artist.fullName || "Unnamed Artist";
  }, [artist]);

  const totalPlays = useMemo(() => {
    return songs.reduce((sum, song) => sum + playCount(song), 0);
  }, [songs]);

  const followersCount = Number(artist?.followersCount || 0);
  const verified = Boolean(artist?.verified || artist?.isVerified);

  const playableSongs = useMemo(() => {
    return songs.filter((song) => song.audioURL || song.audioUrl);
  }, [songs]);

  const popularSongs = useMemo(
    () => [...songs].sort((a, b) => playCount(b) - playCount(a)),
    [songs],
  );

  const releasesByType = useMemo(() => {
    const supported = songs.filter((song) => song.releaseType?.trim());
    return supported.reduce<Record<string, number>>((groups, song) => {
      const key = song.releaseType || "Release";
      groups[key] = (groups[key] || 0) + 1;
      return groups;
    }, {});
  }, [songs]);

  const socialLinks = [
    { label: "Facebook", href: artist?.facebook },
    { label: "Instagram", href: artist?.instagram },
    { label: "YouTube", href: artist?.youtube },
  ].filter((item) => !!item.href);

  async function handleShare() {
    const url =
      typeof window !== "undefined" ? window.location.href : `/artist/${id}`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: `${displayName} on ALOSMUSIC`,
          text: `Check out ${displayName} on ALOSMUSIC`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setNotice("Artist link copied");
      }

      setShareText("✓");
      setTimeout(() => setShareText("↗"), 1800);
    } catch (error) {
      console.error("Share failed:", error);
    }
  }

  async function handleShareSong(song: Song) {
    const title = song.title || "Untitled Song";
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/song/${encodeURIComponent(song.id)}`
        : "";

    try {
      if (navigator.share) {
        await navigator.share({
          title: `${title} on ALOSMUSIC`,
          text: `Listen to ${title} by ${displayName} on ALOSMUSIC`,
          url,
        });
      } else if (navigator.clipboard && url) {
        await navigator.clipboard.writeText(url);
        setNotice("Song link copied");
      }
    } catch (error) {
      console.error("Share failed:", error);
    }
  }

  function handleDownloadSong(song: Song) {
    const audioSrc = song.audioURL || song.audioUrl || "";

    if (!audioSrc) {
      setNotice("This song has no downloadable audio yet.");
      return;
    }

    if (song.allowDownloads === false) {
      setNotice("Free downloads are not enabled by this artist.");
      return;
    }

    window.location.assign(`/api/download?song=${encodeURIComponent(song.id)}`);
  }

  function handlePlay(song: Song) {
    if (activeSongId === song.id) {
      window.dispatchEvent(
        new CustomEvent("alos:player-control", { detail: { action: "toggle" } }),
      );
      return;
    }

    const audioSrc = song.audioURL || song.audioUrl || "";
    const coverSrc = song.coverURL || song.coverUrl || "";

    if (!audioSrc) {
      setNotice("This song has no audio file yet.");
      return;
    }

    const queue = songs
      .filter((item) => item.audioURL || item.audioUrl)
      .map((item) => ({
        id: item.id,
        title: item.title || "Untitled Song",
        artist: displayName,
        genre: item.genre || artist?.genre || "Gospel",
        coverURL: item.coverURL || item.coverUrl || "",
        audioURL: item.audioURL || item.audioUrl || "",
      }));

    const startIndex = queue.findIndex((item) => item.id === song.id);

    if (typeof window !== "undefined") {
      localStorage.setItem("alosmusic_active_song", song.id);
      window.dispatchEvent(new Event("alos:active-song-changed"));
    }

    setActiveSongId(song.id);

    window.dispatchEvent(
      new CustomEvent("alos:play", {
        detail: {
          id: song.id,
          title: song.title || "Untitled Song",
          artist: displayName,
          genre: song.genre || artist?.genre || "Gospel",
          coverURL: coverSrc,
          audioURL: audioSrc,
          queue,
          startIndex,
        },
      }),
    );
  }

  function handlePlayAll() {
    if (!playableSongs.length) return;
    handlePlay(playableSongs[0]);
  }

  if (loading) {
    return (
      <SiteShell title="Artist">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 text-white/70">
          Loading artist...
        </div>
      </SiteShell>
    );
  }

  if (!artist && songs.length === 0) {
    return (
      <SiteShell title="Artist">
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8">
          <h2 className="text-2xl font-semibold text-white">
            Artist profile not found
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-white/60">
            This artist does not have a full profile yet, or the profile record
            has not been created in Firestore.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/artists"
              className="rounded-lg bg-[#60e1c1] px-5 py-3 text-sm font-semibold text-[#081b15] transition hover:bg-[#80f0d5]"
            >
              Back to Artists
            </Link>

            <Link
              href="/upload"
              className="rounded-lg border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Upload Music
            </Link>
          </div>
        </div>
      </SiteShell>
    );
  }

  return (
    <SiteShell title={displayName} showTitle={false}>
      <div className="space-y-6">
        {notice && (
          <div className="music-toast" role="status">
            {notice}
          </div>
        )}

        <div className="overflow-hidden rounded-[30px] border border-white/10 bg-white/[0.04]">
          <div className="relative h-56 w-full md:h-72">
            {artist?.coverURL ? (
              <img
                src={artist.coverURL}
                alt={displayName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full bg-[linear-gradient(120deg,rgba(96,225,193,0.22),rgba(18,29,24,0.95),rgba(16,185,129,0.16))]" />
            )}

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent" />

            <div className="absolute left-6 top-6 rounded-full border border-white/10 bg-black/35 px-3 py-1 text-[10px] uppercase tracking-[0.22em] text-white/75 backdrop-blur">
              Artist Profile
            </div>
          </div>

          <div className="relative px-6 pb-6">
            <div className="-mt-16 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div className="flex flex-col gap-4 md:flex-row md:items-end">
                <div className="h-28 w-28 overflow-hidden rounded-[28px] border-4 border-black bg-white/10 shadow-2xl">
                  {artist?.photoURL ? (
                    <img
                      src={artist.photoURL}
                      alt={displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-4xl text-white/30">
                      ♪
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  <div className="flex items-center gap-3">
                    <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
                      {displayName}
                    </h1>

                    {verified ? (
                      <span className="rounded-full border border-emerald-300/30 bg-emerald-300/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-emerald-200">
                        Verified
                      </span>
                    ) : (
                      <span className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-white/55">
                        Artist
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-white/65">
                    <span>{artist?.genre || "Gospel"}</span>
                    {artist?.location ? (
                      <>
                        <span className="text-white/30">&bull;</span>
                        <span>{artist.location}</span>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 md:min-w-[360px]">
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <div className="text-xs uppercase tracking-[0.18em] text-white/45">
                    Songs
                  </div>
                  <div className="mt-2 text-2xl font-semibold text-white">
                    {songs.length}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <div className="text-xs uppercase tracking-[0.18em] text-white/45">
                    Streams
                  </div>
                  <div className="mt-2 text-2xl font-semibold text-white">
                    {formatCount(totalPlays)}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <div className="text-xs uppercase tracking-[0.18em] text-white/45">
                    Followers
                  </div>
                  <div className="mt-2 text-2xl font-semibold text-white">
                    {formatCount(followersCount)}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handlePlayAll}
                className="inline-flex items-center gap-2 rounded-lg bg-[#60e1c1] px-5 py-3 text-sm font-semibold text-[#081b15] transition hover:bg-[#80f0d5] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!playableSongs.length}
              >
                <span>▶</span>
                <span>Play</span>
              </button>

              <TipArtistButton artistId={id} artistName={displayName} />

              <button
                type="button"
                onClick={handleShare}
                title="Share profile"
                aria-label="Share profile"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-base text-white/80 transition hover:bg-white/[0.08]"
              >
                {shareText}
              </button>

              {socialLinks.map((item) => (
                <Link
                  key={item.label}
                  href={item.href!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-white/80 transition hover:bg-white/[0.08]"
                >
                  {item.label}
                </Link>
              ))}
            </div>

            {artist?.bio ? (
              <div className="mt-6 max-w-3xl rounded-2xl border border-white/10 bg-black/20 p-5">
                <div className="mb-2 text-xs uppercase tracking-[0.2em] text-white/45">
                  About
                </div>
                <p className="text-sm leading-7 text-white/75 md:text-base">
                  {artist.bio}
                </p>
              </div>
            ) : null}
          </div>
        </div>

        <div className="rounded-[30px] border border-white/10 bg-white/[0.03] p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-semibold text-white">Popular</h2>
              <p className="mt-1 text-sm text-white/55">
                Music listeners play from {displayName}
              </p>
            </div>
          </div>

          {songs.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-black/25 p-8 text-center text-white/60">
              No songs uploaded yet.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {popularSongs.map((song) => {
                const songCover = song.coverURL || song.coverUrl || "";
                const isCurrentSong = activeSongId === song.id;

                return (
                  <div
                    key={song.id}
                    className={`rounded-[24px] border bg-black/25 transition duration-300 ${
                      isCurrentSong
                        ? "scale-[1.01] border-[#60e1c1]/70 shadow-[0_0_30px_rgba(96,225,193,0.16)] ring-1 ring-[#60e1c1]/40"
                        : "border-white/10 hover:bg-white/[0.04]"
                    }`}
                  >
                    <div className="relative aspect-[16/10] overflow-hidden rounded-t-[24px] bg-white/[0.04]">
                      {songCover ? (
                        <img
                          src={songCover}
                          alt={song.title || "Song cover"}
                          loading="lazy"
                          className={`h-full w-full object-cover transition duration-500 ${
                            isCurrentSong ? "scale-105" : ""
                          }`}
                        />
                      ) : (
                        <div className="grid h-full w-full place-items-center text-4xl text-white/20">
                          ♫
                        </div>
                      )}

                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

                      {isCurrentSong && (
                        <div className="absolute right-3 top-3 rounded-full bg-[#60e1c1] px-2 py-1 text-[10px] font-semibold text-[#081b15]">
                          Playing
                        </div>
                      )}

                      <div className="absolute bottom-0 left-0 right-0 p-4">
                        <Link
                          href={`/song/${encodeURIComponent(song.id)}`}
                          className="line-clamp-1 text-lg font-semibold text-white hover:text-[#60e1c1]"
                        >
                          {song.title || "Untitled Song"}
                        </Link>
                        <div className="mt-1 text-xs text-white/65">
                          {song.genre || artist?.genre || "Gospel"}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 p-4">
                      <div className="text-xs text-white/55">
                        <SongMetrics song={song} />
                      </div>

                      <div className="flex items-center gap-2">
                        <SongCommerce song={song} />
                        <SongMenu
                          songId={song.id}
                          canDownload={song.allowDownloads !== false}
                          onShare={() => void handleShareSong(song)}
                          onDownload={() => handleDownloadSong(song)}
                        />

                        <button
                          type="button"
                          onClick={() => handlePlay(song)}
                          className={`relative z-10 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                            isCurrentSong
                              ? "bg-[#60e1c1] text-[#081b15]"
                              : "border border-white/10 bg-white/[0.05] text-white/80 hover:bg-white/[0.1]"
                          }`}
                        >
                          {isCurrentSong && isPlaying ? "Pause" : "Play"}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {Object.keys(releasesByType).length > 0 && (
          <div className="rounded-[30px] border border-white/10 bg-white/[0.03] p-6">
            <div className="mb-5">
              <h2 className="text-2xl font-semibold text-white">Releases</h2>
            </div>

            <div className="flex flex-wrap gap-3">
              {Object.entries(releasesByType).map(([type, count]) => (
                <span
                  key={type}
                  className="rounded-lg border border-white/10 bg-black/25 px-4 py-3 text-sm text-white/75"
                >
                  <strong className="text-white">{type}</strong>{" "}
                  <span className="text-white/45">
                    {count} {count === 1 ? "release" : "releases"}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </SiteShell>
  );
}
