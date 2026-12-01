"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { ArrowLeft, Heart, ListMusic, Play, TrendingUp } from "lucide-react";
import SiteShell from "@/components/Site/SiteShell";
import SongMetrics from "@/components/SongMetrics";
import OptimizedCover from "@/components/OptimizedCover";
import { db } from "@/lib/firebase";
import { playCount, publishable } from "@/lib/content-policy";
import {
  normalizeTrack,
  playMusic,
  readSavedSongs,
  toggleSavedSong,
  type MusicTrack,
} from "@/lib/music-library";

export default function CatalogCollections({
  mode,
}: {
  mode: "trending" | "playlists";
}) {
  const [songs, setSongs] = useState<MusicTrack[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const sync = () => setSaved(readSavedSongs());
    sync();
    window.addEventListener("alos:library-changed", sync);
    const unsubscribe = onSnapshot(
      query(collection(db, "songs"), orderBy("createdAt", "desc"), limit(120)),
      (snapshot) => {
        setSongs(
          snapshot.docs
            .filter((doc) => publishable(doc.data()))
            .map((doc) =>
              normalizeTrack({ ...doc.data(), id: doc.id } as MusicTrack),
            )
            .filter((song) => song.audioURL),
        );
        setLoading(false);
      },
      () => {
        setError("Music could not be loaded. Please try again later.");
        setLoading(false);
      },
    );
    return () => {
      unsubscribe();
      window.removeEventListener("alos:library-changed", sync);
    };
  }, []);

  const ranked = useMemo(
    () =>
      [...songs]
        .sort(
          (a, b) =>
            playCount(b) - playCount(a) ||
            Number(b.createdAt?.seconds || 0) -
              Number(a.createdAt?.seconds || 0),
        )
        .slice(0, 30),
    [songs],
  );

  const collections = useMemo(() => {
    const genres = [
      ...new Set(
        songs
          .map((song) => song.genre?.trim())
          .filter((genre): genre is string => !!genre),
      ),
    ].sort();
    return [
      {
        name: "Saved songs",
        tracks: songs.filter((song) => saved.includes(song.id)),
      },
      ...genres.map((name) => ({
        name,
        tracks: songs.filter((song) => song.genre?.trim() === name),
      })),
    ];
  }, [songs, saved]);

  const selectedCollection = collections.find((item) => item.name === selected);
  const trending = mode === "trending";
  const tracks = trending ? ranked : selectedCollection?.tracks || [];
  const title = trending ? "Trending" : selectedCollection?.name || "Playlists";

  const rows = (items: MusicTrack[]) => (
    <div className="release-rows">
      {items.map((song, index) => (
        <article key={song.id}>
          <span className="release-rank">{index + 1}</span>
          <OptimizedCover
            width={56}
            height={56}
            sizes="56px"
            src={song.coverURL}
            alt={song.title}
          />
          <div>
            <h3>
              <Link
                href={`/song/${encodeURIComponent(song.id)}`}
                className="hover:text-[#60e1c1] hover:underline"
              >
                {song.title}
              </Link>
            </h3>
            <p>{song.artist}</p>
            <SongMetrics song={song} />
          </div>
          <button
            className={`music-icon ${saved.includes(song.id) ? "is-active" : ""}`}
            aria-label={`Save ${song.title}`}
            title="Save song"
            aria-pressed={saved.includes(song.id)}
            onClick={() => toggleSavedSong(song.id)}
          >
            <Heart
              size={17}
              fill={saved.includes(song.id) ? "currentColor" : "none"}
            />
          </button>
          <button
            className="music-icon"
            aria-label={`Play ${song.title}`}
            title="Play song"
            onClick={() => playMusic(song, items)}
          >
            <Play size={18} fill="currentColor" />
          </button>
        </article>
      ))}
    </div>
  );

  return (
    <SiteShell title={title} showTitle={false}>
      <div className="music-browser">
        <header className="browse-heading">
          <div>
            <span className="music-eyebrow">
              ALOSMUSIC / {trending ? "DISCOVER" : "YOUR COLLECTIONS"}
            </span>
            <h1>{title}</h1>
            <p>
              {trending
                ? "Most played across ALOSMusic."
                : selectedCollection
                  ? `${tracks.length} songs`
                  : "Saved favorites and genre collections."}
            </p>
          </div>
          {(trending || selectedCollection) && (
            <button
              className="music-primary"
              disabled={!tracks.length}
              onClick={() => playMusic(tracks[0], tracks)}
            >
              <Play size={16} fill="currentColor" /> Play all
            </button>
          )}
        </header>

        {loading ? (
          <div className="discovery-grid">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="release-skeleton" />
            ))}
          </div>
        ) : error ? (
          <div className="library-empty" role="alert">
            {error}
          </div>
        ) : trending ? (
          !tracks.length ? (
            <div className="library-empty">
              <TrendingUp size={30} />
              <h3>No trending songs yet</h3>
            </div>
          ) : (
            <>
              <div className="section-heading">
                <h2>In the spotlight</h2>
                <span>Top {Math.min(5, tracks.length)} tracks</span>
              </div>
              <div className="discovery-grid">
                {tracks.slice(0, 5).map((song, index) => (
                  <article className="discovery-item" key={song.id}>
                    <button
                      className="discovery-art"
                      aria-label={`Play ${song.title}`}
                      onClick={() => playMusic(song, tracks)}
                    >
                      <OptimizedCover
                        width={240}
                        height={240}
                        sizes="(max-width: 640px) 160px, 210px"
                        priority={index < 3}
                        src={song.coverURL}
                        alt={song.title}
                      />
                      <span className="discovery-rank">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="discovery-play">
                        <Play size={18} fill="currentColor" />
                      </span>
                    </button>
                    <h3>
                      <Link
                        href={`/song/${encodeURIComponent(song.id)}`}
                        className="hover:text-[#60e1c1]"
                      >
                        {song.title}
                      </Link>
                    </h3>
                    <p>{song.artist}</p>
                    <SongMetrics song={song} />
                  </article>
                ))}
              </div>
              <div className="section-heading">
                <h2>Trending songs</h2>
                <span>{tracks.length} tracks</span>
              </div>
              {rows(tracks)}
            </>
          )
        ) : selectedCollection ? (
          <>
            <button
              className="collection-back"
              onClick={() => setSelected(null)}
            >
              <ArrowLeft size={16} /> All collections
            </button>
            {tracks.length ? (
              rows(tracks)
            ) : (
              <div className="library-empty">
                <Heart size={30} />
                <h3>No saved songs yet</h3>
                <Link className="music-primary" href="/browse">
                  Browse music
                </Link>
              </div>
            )}
          </>
        ) : (
          <div className="discovery-grid playlist-grid">
            {collections.map((item) => (
              <article className="discovery-item" key={item.name}>
                <button
                  className="discovery-art playlist-art"
                  onClick={() => setSelected(item.name)}
                  aria-label={`Open ${item.name}`}
                >
                  {item.tracks.length ? (
                    <div className="collection-mosaic">
                      {Array.from({ length: 4 }, (_, i) => (
                        <OptimizedCover
                          key={i}
                          width={140}
                          height={140}
                          sizes="120px"
                          src={item.tracks[i % item.tracks.length].coverURL}
                          alt=""
                        />
                      ))}
                    </div>
                  ) : (
                    <ListMusic size={42} />
                  )}
                </button>
                <h3>
                  <button onClick={() => setSelected(item.name)}>
                    {item.name}
                  </button>
                </h3>
                <p>{item.tracks.length} songs</p>
                <button
                  className="music-icon collection-play"
                  title={`Play ${item.name}`}
                  aria-label={`Play ${item.name}`}
                  disabled={!item.tracks.length}
                  onClick={() => playMusic(item.tracks[0], item.tracks)}
                >
                  <Play size={18} fill="currentColor" />
                </button>
              </article>
            ))}
          </div>
        )}
      </div>
    </SiteShell>
  );
}
