"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { doc, getDoc } from "firebase/firestore";
import {
  ArrowLeft,
  Calendar,
  Download,
  Globe2,
  Heart,
  ListPlus,
  Music2,
  Play,
  Share2,
  ShieldAlert,
} from "lucide-react";
import SiteShell from "@/components/Site/SiteShell";
import SongCommerce from "@/components/SongCommerce";
import SongDates from "@/components/SongDates";
import TipArtistButton from "@/components/TipArtistButton";
import { db } from "@/lib/firebase";
import { playCount, publishable } from "@/lib/content-policy";
import {
  normalizeTrack,
  playMusic,
  readSavedSongs,
  shareMusic,
  toggleSavedSong,
  type MusicTrack,
} from "@/lib/music-library";
import type { ServerSong } from "@/lib/seo";

export default function SongDetailClient({
  songId,
  initialSong,
  relatedSongs,
}: {
  songId: string;
  initialSong: ServerSong | null;
  relatedSongs: ServerSong[];
}) {
  const [song, setSong] = useState<ServerSong | null>(initialSong);
  const [loading, setLoading] = useState(!initialSong);
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const sync = () => setSaved(readSavedSongs().includes(songId));
    sync();
    window.addEventListener("alos:library-changed", sync);
    return () => window.removeEventListener("alos:library-changed", sync);
  }, [songId]);

  useEffect(() => {
    if (initialSong) return;
    let active = true;
    async function load() {
      try {
        const snap = await getDoc(doc(db, "songs", songId));
        if (!active) return;
        if (snap.exists() && publishable(snap.data())) {
          const data = snap.data();
          setSong({
            ...normalizeTrack({ ...data, id: snap.id } as MusicTrack),
            uid: typeof data.uid === "string" ? data.uid : undefined,
            country: typeof data.country === "string" ? data.country : undefined,
            releaseType:
              typeof data.releaseType === "string"
                ? data.releaseType
                : undefined,
            mood: typeof data.mood === "string" ? data.mood : undefined,
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [initialSong, songId]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  if (loading) {
    return (
      <SiteShell title="Song" showTitle={false}>
        <div className="mx-auto max-w-4xl rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-white/70">
          Loading song...
        </div>
      </SiteShell>
    );
  }

  if (!song) {
    return (
      <SiteShell title="Song not found" showTitle={false}>
        <div className="mx-auto max-w-3xl rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center">
          <Music2 size={36} className="mx-auto text-white/35" />
          <h1 className="mt-4 text-2xl font-bold text-white">
            Release not found
          </h1>
          <p className="mt-2 text-sm text-white/60">
            This track may have been removed or is still pending gospel &amp;
            rights review.
          </p>
          <Link
            href="/browse"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#60e1c1] px-6 py-3 text-sm font-semibold text-[#081b15]"
          >
            <ArrowLeft size={16} />
            Browse music
          </Link>
        </div>
      </SiteShell>
    );
  }

  const queue: MusicTrack[] = [
    song,
    ...relatedSongs.filter((item) => item.id !== song.id),
  ];

  const handlePlay = () => {
    if (!song.audioURL) {
      setNotice("Audio isn't available for this release yet.");
      return;
    }
    playMusic(song, queue);
  };

  const handleSave = () => {
    const nowSaved = toggleSavedSong(song.id);
    setNotice(nowSaved ? "Saved to your library" : "Removed from saved songs");
  };

  const handleShare = () => {
    void shareMusic(song)
      .then(setNotice)
      .catch((err: Error) => {
        if (err.name !== "AbortError")
          setNotice("Couldn't share right now. Please try again.");
      });
  };

  return (
    <SiteShell title={`${song.title} — ${song.artist}`} showTitle={false}>
      <div className="mx-auto max-w-5xl space-y-8 pb-20">
        {notice && (
          <div className="music-toast" role="status">
            {notice}
          </div>
        )}

        <Link
          href="/browse"
          className="inline-flex items-center gap-2 text-sm text-white/65 transition hover:text-white"
        >
          <ArrowLeft size={16} />
          Back to Browse
        </Link>

        <article className="overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.04] p-6 md:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end">
            <div className="relative h-56 w-56 shrink-0 self-center overflow-hidden rounded-2xl border border-white/15 bg-[#281925] shadow-2xl md:h-64 md:w-64 md:self-auto">
              <img
                src={song.coverURL || "/default-cover.jpg"}
                alt={`${song.title} by ${song.artist} cover art`}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#c6a6ba]">
                <span>{song.genre || "Gospel"}</span>
                {song.releaseType && (
                  <>
                    <span className="text-white/30">&bull;</span>
                    <span>{song.releaseType}</span>
                  </>
                )}
                {song.country && (
                  <>
                    <span className="text-white/30">&bull;</span>
                    <span className="inline-flex items-center gap-1">
                      <Globe2 size={13} />
                      {song.country}
                    </span>
                  </>
                )}
              </div>

              <h1 className="text-3xl font-black tracking-tight text-white md:text-5xl">
                {song.title}
              </h1>

              <div className="flex flex-wrap items-center gap-3 text-base text-white/80">
                {song.uid ? (
                  <Link
                    href={`/artist/${encodeURIComponent(song.uid)}`}
                    className="font-semibold text-[#60e1c1] hover:underline"
                  >
                    {song.artist}
                  </Link>
                ) : (
                  <span className="font-semibold">{song.artist}</span>
                )}
                <span className="text-white/30">&bull;</span>
                <span className="text-sm text-white/60">
                  {playCount(song).toLocaleString()} verified plays
                </span>
                {song.releaseDate && (
                  <>
                    <span className="text-white/30">&bull;</span>
                    <span className="inline-flex items-center gap-1 text-sm text-white/60">
                      <Calendar size={14} />
                      {song.releaseDate}
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handlePlay}
                  disabled={!song.audioURL}
                  className="inline-flex items-center gap-2 rounded-full bg-[#60e1c1] px-6 py-3 text-sm font-bold text-[#081b15] transition hover:bg-[#80f0d5] disabled:opacity-45"
                >
                  <Play size={18} fill="currentColor" />
                  Play now
                </button>

                <SongCommerce song={song} />

                <TipArtistButton
                  artistId={song.uid}
                  artistName={song.artist}
                  songId={song.id}
                />

                <button
                  type="button"
                  onClick={handleSave}
                  aria-pressed={saved}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium transition ${
                    saved
                      ? "border-[#60e1c1]/50 bg-[#60e1c1]/15 text-[#60e1c1]"
                      : "border-white/15 bg-white/5 text-white/85 hover:bg-white/10"
                  }`}
                >
                  <Heart size={16} fill={saved ? "currentColor" : "none"} />
                  {saved ? "Saved" : "Save"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(
                      new CustomEvent("alos:queue-add", { detail: song }),
                    );
                    setNotice("Added to queue");
                  }}
                  disabled={!song.audioURL}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white/85 transition hover:bg-white/10"
                >
                  <ListPlus size={16} />
                  Queue
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white/85 transition hover:bg-white/10"
                >
                  <Share2 size={16} />
                  Share
                </button>

                {song.allowDownloads !== false && song.audioURL && (
                  <a
                    href={`/api/download?song=${encodeURIComponent(song.id)}`}
                    className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white/85 transition hover:bg-white/10"
                  >
                    <Download size={16} />
                    Download MP3
                  </a>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3 text-xs text-white/50">
                <SongDates song={song} details />
                <Link
                  href={`/report?song=${encodeURIComponent(song.id)}`}
                  className="inline-flex items-center gap-1.5 hover:text-white"
                >
                  <ShieldAlert size={14} />
                  Report copyright or content issue
                </Link>
              </div>
            </div>
          </div>
        </article>

        {song.lyrics && (
          <section className="rounded-[26px] border border-white/10 bg-white/[0.03] p-6 md:p-8">
            <h2 className="text-xl font-bold text-white">
              Lyrics &amp; Gospel Message
            </h2>
            <div className="mt-4 whitespace-pre-line text-sm leading-7 text-white/75 md:text-base">
              {song.lyrics}
            </div>
          </section>
        )}

        {relatedSongs.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">
                More Gospel Music
              </h2>
              <Link
                href="/browse"
                className="text-sm font-medium text-[#60e1c1] hover:underline"
              >
                Explore all
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {relatedSongs.slice(0, 8).map((item) => (
                <article
                  key={item.id}
                  className="group rounded-2xl border border-white/10 bg-white/[0.03] p-3 transition hover:bg-white/[0.06]"
                >
                  <button
                    type="button"
                    onClick={() => playMusic(item, queue)}
                    aria-label={`Play ${item.title}`}
                    className="relative block aspect-square w-full overflow-hidden rounded-xl bg-[#281925]"
                  >
                    <img
                      src={item.coverURL || "/default-cover.jpg"}
                      alt={`${item.title} cover`}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <span className="absolute bottom-2 right-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#60e1c1] text-[#081b15] shadow-lg">
                      <Play size={18} fill="currentColor" />
                    </span>
                  </button>
                  <h3 className="mt-3 truncate text-sm font-semibold text-white">
                    <Link
                      href={`/song/${encodeURIComponent(item.id)}`}
                      className="hover:text-[#60e1c1]"
                    >
                      {item.title}
                    </Link>
                  </h3>
                  <p className="mt-0.5 truncate text-xs text-white/55">
                    {item.artist}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </SiteShell>
  );
}
