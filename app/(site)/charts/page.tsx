"use client";
import SongMetrics from "@/components/SongMetrics";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import {
  Download,
  Heart,
  ListMusic,
  ListPlus,
  Loader2,
  MoreHorizontal,
  Music2,
  Play,
  Share2,
  Sparkles,
  TrendingUp,
  UserRound,
} from "lucide-react";
import SiteShell from "@/components/Site/SiteShell";
import SongCommerce from "@/components/SongCommerce";
import OptimizedCover from "@/components/OptimizedCover";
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

type ChartSong = MusicTrack & {
  country?: string;
};

const tabs = [
  { id: "top", label: "Top Songs", icon: ListMusic },
  { id: "trending", label: "Trending", icon: TrendingUp },
  { id: "new", label: "New Releases", icon: Sparkles },
  { id: "artists", label: "Top Artists", icon: UserRound },
] as const;

type ChartTab = (typeof tabs)[number]["id"];

function formatCount(value?: number) {
  return Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Number(value || 0));
}

function byCreatedAt(song: ChartSong) {
  return Number(song.createdAt?.seconds || 0);
}

export default function ChartsPage() {
  const [songs, setSongs] = useState<ChartSong[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<ChartTab>("top");
  const [activeSongId, setActiveSongId] = useState("");
  const [saved, setSaved] = useState<string[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    return onSnapshot(
      query(collection(db, "songs"), orderBy("createdAt", "desc"), limit(120)),
      (snapshot) => {
        setSongs(
          snapshot.docs
            .map((doc) =>
              normalizeTrack({
                ...doc.data(),
                id: doc.id,
              } as MusicTrack),
            )
            .filter(publishable),
        );
        setLoading(false);
      },
      () => {
        setSongs([]);
        setLoading(false);
      },
    );
  }, []);

  useEffect(() => {
    const sync = () => {
      setSaved(readSavedSongs());
      setActiveSongId(localStorage.getItem("alosmusic_active_song") || "");
    };

    sync();
    window.addEventListener("alos:library-changed", sync);
    window.addEventListener("alos:active-song-changed", sync);

    return () => {
      window.removeEventListener("alos:library-changed", sync);
      window.removeEventListener("alos:active-song-changed", sync);
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const topSongs = useMemo(
    () => [...songs].sort((a, b) => playCount(b) - playCount(a)),
    [songs],
  );

  const trendingSongs = useMemo(
    () =>
      [...songs].sort((a, b) => {
        const streamDelta = playCount(b) - playCount(a);
        return streamDelta || byCreatedAt(b) - byCreatedAt(a);
      }),
    [songs],
  );

  const newSongs = useMemo(
    () => [...songs].sort((a, b) => byCreatedAt(b) - byCreatedAt(a)),
    [songs],
  );

  const topArtists = useMemo(() => {
    const map = new Map<
      string,
      { artist: string; streams: number; songs: number; coverURL: string }
    >();

    songs.forEach((song) => {
      const artist = song.artist || "Unknown artist";
      const current = map.get(artist) || {
        artist,
        streams: 0,
        songs: 0,
        coverURL: song.coverURL || "/default-cover.jpg",
      };

      current.streams += playCount(song);
      current.songs += 1;
      if (!current.coverURL && song.coverURL) current.coverURL = song.coverURL;
      map.set(artist, current);
    });

    return [...map.values()].sort((a, b) => b.streams - a.streams);
  }, [songs]);

  const rankedSongs =
    tab === "new" ? newSongs : tab === "trending" ? trendingSongs : topSongs;

  function play(song: ChartSong) {
    if (!song.audioURL) {
      setNotice("Audio isn't available for this release yet.");
      return;
    }

    playMusic(song, rankedSongs);
  }

  function save(song: ChartSong) {
    const nowSaved = toggleSavedSong(song.id);
    setNotice(nowSaved ? "Added to your saved songs" : "Removed from saved songs");
  }

  function share(song: ChartSong) {
    void shareMusic(song)
      .then(setNotice)
      .catch((error: Error) => {
        if (error.name !== "AbortError") setNotice("Couldn't share this song.");
      });
  }

  return (
    <SiteShell title="Charts" showTitle={false}>
      <div className="music-browser space-y-8 pb-24">
        {notice && (
          <div className="music-toast" role="status">
            {notice}
          </div>
        )}

        <header className="browse-heading">
          <div>
            <span className="music-eyebrow">REAL-TIME RANKING</span>
            <h1>ALOSMusic Charts</h1>
            <p>The music listeners are playing right now.</p>
          </div>

          <button
            type="button"
            disabled={!rankedSongs.some((song) => song.audioURL)}
            className="music-primary"
            onClick={() => {
              const firstPlayable = rankedSongs.find((song) => song.audioURL);
              if (firstPlayable) play(firstPlayable);
            }}
          >
            <Play size={16} fill="currentColor" />
            Play chart
          </button>
        </header>

        <div className="library-tabs" role="tablist" aria-label="Chart filters">
          {tabs.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={tab === item.id ? "selected" : ""}
                onClick={() => setTab(item.id)}
              >
                <Icon size={17} />
                {item.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="library-empty">
            <Loader2 size={30} className="animate-spin text-[#60e1c1]" />
            <h3>Loading charts...</h3>
            <p>Fetching current ALOSMusic releases.</p>
          </div>
        ) : tab === "artists" ? (
          topArtists.length ? (
            <section className="catalog-list">
              <div className="space-y-2">
                {topArtists.map((artist, index) => (
                  <article
                    key={artist.artist}
                    className="catalog-song grid-cols-[32px_52px_minmax(0,1fr)_80px] md:grid-cols-[40px_56px_minmax(0,1fr)_110px]"
                  >
                    <span className="song-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <img
                      src={artist.coverURL || "/default-cover.jpg"}
                      alt=""
                      className="h-12 w-12 rounded-md object-cover"
                    />
                    <div className="catalog-song-meta min-w-0">
                      <h3>{artist.artist}</h3>
                      <p>
                        {artist.songs} {artist.songs === 1 ? "song" : "songs"}
                      </p>
                    </div>
                    <span className="song-streams text-right">
                      {formatCount(artist.streams)} <span>streams</span>
                    </span>
                  </article>
                ))}
              </div>
            </section>
          ) : (
            <div className="library-empty">
              <UserRound size={32} />
              <h3>No chart data yet</h3>
              <p>Charts will appear as listeners begin streaming music.</p>
            </div>
          )
        ) : rankedSongs.length ? (
          <section className="catalog-list">
            <div className="song-list-heading">
              <span>#</span>
              <span>Title / artist</span>
              <span>Genre</span>
              <span>Streams</span>
              <span />
            </div>

            {rankedSongs.map((song, index) => {
              const isActive = activeSongId === song.id;
              const isSaved = saved.includes(song.id);

              return (
                <article
                  key={song.id}
                  className={`catalog-song ${isActive ? "active-song" : ""}`}
                >
                  <span className="song-number">
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <button
                    type="button"
                    className="catalog-art"
                    aria-label={`Play ${song.title} by ${song.artist}`}
                    onClick={() => play(song)}
                  >
                    <OptimizedCover
                      src={song.coverURL}
                      alt={song.title}
                      width={96}
                      height={96}
                      sizes="64px"
                    />
                    <span className="art-play">
                      <Play size={20} fill="currentColor" />
                    </span>
                  </button>

                  <div className="catalog-song-meta">
                    <h3 title={song.title}>
                      <Link
                        href={`/song/${encodeURIComponent(song.id)}`}
                        className="hover:text-[#60e1c1] hover:underline"
                      >
                        {song.title}
                      </Link>
                    </h3>
                    <p title={song.artist}>{song.artist}</p>
                    <SongMetrics song={song} />
                  </div>

                  <span className="song-genre">{song.genre || "Gospel"}</span>
                  <span className="song-streams">
                    {formatCount(playCount(song))} <span>streams</span>
                  </span>

                  <div className="song-actions">
                    <button
                      type="button"
                      className={`music-icon ${isSaved ? "is-active" : ""}`}
                      aria-label={isSaved ? "Remove from saved songs" : "Save song"}
                      aria-pressed={isSaved}
                      onClick={() => save(song)}
                    >
                      <Heart size={17} fill={isSaved ? "currentColor" : "none"} />
                    </button>
                    <SongCommerce song={song} />
                    <button
                      type="button"
                      className="music-icon"
                      aria-label={`Share ${song.title}`}
                      title={`Share ${song.title}`}
                      onClick={() => share(song)}
                    >
                      <Share2 size={16} />
                    </button>
                    <details className="song-menu">
                      <summary
                        title={`More options for ${song.title}`}
                        aria-label={`More options for ${song.title}`}
                      >
                        <MoreHorizontal size={18} aria-hidden="true" />
                      </summary>
                      <div>
                        <button type="button" onClick={() => play(song)}>
                          <Play size={15} />
                          Play now
                        </button>
                        <Link href={`/song/${encodeURIComponent(song.id)}`}>
                          View song &amp; lyrics
                        </Link>
                        <button type="button" onClick={() => share(song)}>
                          <Share2 size={15} />
                          Share song
                        </button>
                        <button
                          type="button"
                          disabled={!song.audioURL}
                          onClick={() => {
                            window.dispatchEvent(
                              new CustomEvent("alos:queue-add", { detail: song }),
                            );
                            setNotice("Added to queue");
                          }}
                        >
                          <ListPlus size={16} />
                          Add to queue
                        </button>
                        {song.allowDownloads !== false && song.audioURL && (
                          <a
                            href={`/api/download?song=${encodeURIComponent(song.id)}`}
                          >
                            <Download size={15} />
                            Download
                          </a>
                        )}
                        <Link
                          href={`/report?song=${encodeURIComponent(song.id)}`}
                        >
                          Report content or rights
                        </Link>
                      </div>
                    </details>
                  </div>
                </article>
              );
            })}
          </section>
        ) : (
          <div className="library-empty">
            <Music2 size={32} />
            <h3>No chart data yet</h3>
            <p>Charts will appear as listeners begin streaming music.</p>
          </div>
        )}
      </div>
    </SiteShell>
  );
}
