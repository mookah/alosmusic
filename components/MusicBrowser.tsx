"use client";
import SongMetrics from "@/components/SongMetrics";
import SongDates from "@/components/SongDates";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { publishable, playCount } from "@/lib/content-policy";
import HomeHero from "@/components/Player/HomeHero";
import SongCommerce from "@/components/SongCommerce";
import AdPlacement from "@/components/AdPlacement";
import AdSensePlacement from "@/components/AdSensePlacement";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Check,
  Disc3,
  Download,
  Heart,
  LayoutGrid,
  List,
  ListPlus,
  Music2,
  Play,
  Search,
  Share2,
  Shuffle,
  X,
} from "lucide-react";
import SiteShell from "@/components/Site/SiteShell";
import { auth, db } from "@/lib/firebase";
import {
  normalizeTrack,
  playMusic,
  readSavedSongs,
  shareMusic,
  syncSavedSongsFromCloud,
  toggleSavedSong,
  type MusicTrack,
} from "@/lib/music-library";

const GENRES = [
  "All",
  "Gospel",
  "Worship",
  "Praise",
  "Afro Gospel",
  "Acoustic",
  "Choir",
];
const MOODS = [
  { genre: "Worship", color: "#234e46", label: "A moment of worship" },
  { genre: "Praise", color: "#824637", label: "Turn up the praise" },
  { genre: "Afro Gospel", color: "#6d5e2a", label: "Faith. Rhythm. Soul." },
  { genre: "Acoustic", color: "#405578", label: "Slow it down" },
];
function count(value: number) {
  return Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function Cover({
  song,
  className = "",
}: {
  song: MusicTrack;
  className?: string;
}) {
  return (
    <img
      className={className}
      src={song.coverURL || "/default-cover.jpg"}
      alt={`${song.title} cover`}
      loading="lazy"
      onError={(event) => {
        if (!event.currentTarget.src.endsWith("/default-cover.jpg"))
          event.currentTarget.src = "/default-cover.jpg";
      }}
    />
  );
}

export default function MusicBrowser({
  library = false,
  home = false,
  initialSongs = [],
}: {
  library?: boolean;
  home?: boolean;
  initialSongs?: MusicTrack[];
}) {
  const [songs, setSongs] = useState<MusicTrack[]>(initialSongs);
  const [loading, setLoading] = useState(initialSongs.length === 0),
    [error, setError] = useState("");
  const [search, setSearch] = useState(""),
    [genre, setGenre] = useState("All");
  const [tab, setTab] = useState("all"),
    [view, setView] = useState("grid"),
    [sort, setSort] = useState("latest");
  const [saved, setSaved] = useState<string[]>([]),
    [recent, setRecent] = useState<string[]>([]);
  const [active, setActive] = useState(""),
    [playing, setPlaying] = useState(false);
  const [notice, setNotice] = useState(""),
    [sharedSong, setSharedSong] = useState("");
  const [reload, setReload] = useState(0);
  const releaseShelf = useRef<HTMLDivElement>(null);
  const [releaseEdges, setReleaseEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const shelf = releaseShelf.current;
    if (!shelf) return;
    const update = () => setReleaseEdges({
      start: shelf.scrollLeft <= 1,
      end: shelf.scrollLeft + shelf.clientWidth >= shelf.scrollWidth - 1,
    });
    const observer = new ResizeObserver(update);
    observer.observe(shelf);
    shelf.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      shelf.removeEventListener("scroll", update);
    };
  }, [loading, songs, library]);
  const scrollReleases = (direction: number) => {
    const shelf = releaseShelf.current;
    if (!shelf) return;
    const card = shelf.firstElementChild as HTMLElement | null;
    shelf.scrollBy({ left: direction * ((card?.offsetWidth || shelf.clientWidth) + 16), behavior: "smooth" });
  };
  const load = useCallback(() => setReload((value) => value + 1), []);
  useEffect(() => {
    if (initialSongs.length === 0) setLoading(true);
    setError("");
    return onSnapshot(
      query(collection(db, "songs"), orderBy("createdAt", "desc"), limit(120)),
      (snapshot) => {
        setSongs(
          snapshot.docs
            .map((doc) =>
              normalizeTrack({ ...doc.data(), id: doc.id } as MusicTrack),
            )
            .filter(publishable),
        );
        setLoading(false);
      },
      () => {
        if (initialSongs.length === 0) {
          setError("The music library couldn't load. Please try again.");
        }
        setLoading(false);
      },
    );
  }, [reload, initialSongs.length]);
  useEffect(() => {
    return onAuthStateChanged(auth, (current) => {
      if (current) void syncSavedSongsFromCloud(current.uid);
    });
  }, []);
  useEffect(() => {
    const sync = () => {
      setSaved(readSavedSongs());
      try {
        const value: unknown = JSON.parse(
          localStorage.getItem("alosmusic_recent_songs") || "[]",
        );
        setRecent(
          Array.isArray(value)
            ? value.filter((id): id is string => typeof id === "string")
            : [],
        );
      } catch {
        setRecent([]);
      }
      setActive(localStorage.getItem("alosmusic_active_song") || "");
    };
    const playback = (event: Event) =>
      setPlaying(
        Boolean((event as CustomEvent<{ playing: boolean }>).detail.playing),
      );
    sync();
    const params = new URLSearchParams(window.location.search);
    setSharedSong(params.get("song") || "");
    const initialQuery = params.get("q");
    if (initialQuery) setSearch(initialQuery);
    window.addEventListener("alos:library-changed", sync);
    window.addEventListener("alos:active-song-changed", sync);
    window.addEventListener("alos:playback-state", playback);
    return () => {
      window.removeEventListener("alos:library-changed", sync);
      window.removeEventListener("alos:active-song-changed", sync);
      window.removeEventListener("alos:playback-state", playback);
    };
  }, []);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(""), 3000);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  const genres = useMemo(
    () => [
      ...new Set([
        ...GENRES,
        ...songs
          .map((song) => song.genre)
          .filter((value): value is string => Boolean(value)),
      ]),
    ],
    [songs],
  );
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const result = songs.filter(
      (song) =>
        (tab === "all" ||
          (tab === "saved"
            ? saved.includes(song.id)
            : recent.includes(song.id))) &&
        (genre === "All" ||
          song.genre?.toLowerCase() === genre.toLowerCase()) &&
        (!term ||
          `${song.title} ${song.artist} ${song.genre || ""}`
            .toLowerCase()
            .includes(term)),
    );
    if (tab === "recent")
      return result.sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id));
    if (sort === "popular") result.sort((a, b) => playCount(b) - playCount(a));
    if (sort === "title") result.sort((a, b) => a.title.localeCompare(b.title));
    return result;
  }, [songs, search, genre, tab, saved, recent, sort]);
  const trending = useMemo(
    () => [...songs].sort((a, b) => playCount(b) - playCount(a)).slice(0, 4),
    [songs],
  );
  const shared = songs.find((song) => song.id === sharedSong);
  const play = (song: MusicTrack, source = filtered) => {
    if (!song.audioURL) {
      setNotice("Audio isn't available for this release yet.");
      return;
    }
    if (active === song.id) {
      window.dispatchEvent(
        new CustomEvent("alos:player-control", { detail: { action: "toggle" } }),
      );
      return;
    }
    playMusic(song, source);
  };
  const share = (song: MusicTrack) => {
    void shareMusic(song)
      .then(setNotice)
      .catch((err: Error) => {
        if (err.name !== "AbortError")
          setNotice("Couldn't share. Please try again.");
      });
  };
  const save = (song: MusicTrack) => {
    const nowSaved = toggleSavedSong(song.id);
    setNotice(
      nowSaved ? "Added to your saved songs" : "Removed from saved songs",
    );
  };
  const addToQueue = (song: MusicTrack) => {
    window.dispatchEvent(new CustomEvent("alos:queue-add", { detail: song }));
    setNotice("Added to queue");
  };
  const icon = (
    label: string,
    children: React.ReactNode,
    action: () => void,
    selected = false,
  ) => (
    <button
      type="button"
      className={`music-icon ${selected ? "is-active" : ""}`}
      title={label}
      aria-label={label}
      aria-pressed={selected}
      onClick={action}
    >
      {children}
    </button>
  );
  const actions = (song: MusicTrack) => (
    <div className="song-actions">
      {icon(
        saved.includes(song.id) ? `Unsave ${song.title}` : `Save ${song.title}`,
        <Heart
          size={17}
          fill={saved.includes(song.id) ? "currentColor" : "none"}
        />,
        () => save(song),
        saved.includes(song.id),
      )}
      <SongCommerce song={song} />
      <details className="song-menu">
        <summary
          title={`More options for ${song.title}`}
          aria-label={`More options for ${song.title}`}
        >
          <span aria-hidden="true">...</span>
        </summary>
        <div>
          <Link href={`/song/${encodeURIComponent(song.id)}`}>
            View song &amp; lyrics
          </Link>
          <button onClick={() => share(song)}>
            <Share2 size={15} />
            Share song
          </button>
          <button onClick={() => addToQueue(song)} disabled={!song.audioURL}>
            <ListPlus size={16} />
            Add to queue
          </button>
          {song.allowDownloads && song.audioURL && (
            <a href={`/api/download?song=${encodeURIComponent(song.id)}`}>
              <Download size={15} />
              Download
            </a>
          )}
          <Link href={`/report?song=${encodeURIComponent(song.id)}`}>
            Report content or rights
          </Link>
          <SongDates song={song} details />
        </div>
      </details>
    </div>
  );

  return (
    <SiteShell title={library ? "Your Library" : "Browse"} showTitle={false}>
      <div className="music-browser">
        {home && <HomeHero songs={songs} />}
        {!library && <AdPlacement />}
        {!library && <AdSensePlacement />}
        {notice && (
          <div className="music-toast" role="status">
            <Check size={16} />
            {notice}
          </div>
        )}
        <header className="browse-heading">
          <div>
            <span className="music-eyebrow">
              {library ? "YOUR COLLECTION" : "DISCOVER ALOSMUSIC"}
            </span>
            {home ? (
              <h2>Discover gospel music</h2>
            ) : (
              <h1>{library ? "Your Library" : "Browse"}</h1>
            )}
            <p>
              {library
                ? "The songs you keep coming back to."
                : "Fresh voices. Familiar favorites. Music with meaning."}
            </p>
          </div>
          <div className="browse-search">
            <Search size={19} />
            <input
              aria-label="Search music"
              placeholder="Songs, artists, genres"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search &&
              icon("Clear search", <X size={16} />, () => setSearch(""))}
          </div>
        </header>
        {shared && (
          <div className="shared-release">
            <Cover song={shared} />
            <div>
              <span className="music-eyebrow">SHARED WITH YOU</span>
              <strong>{shared.title}</strong>
              <p>{shared.artist}</p>
            </div>
            <button
              className="music-primary"
              onClick={() => play(shared, songs)}
            >
              <Play size={17} fill="currentColor" />
              Play
            </button>
            {icon("Dismiss shared song", <X size={18} />, () =>
              setSharedSong(""),
            )}
          </div>
        )}
        {!library && !search && tab === "all" && genre === "All" && (
          <>
            <section className="genre-section" aria-label="Genres and moods">
              <div className="section-title">
                <h2>Find your mood</h2>
                <span>Gospel, praise & worship</span>
              </div>
              <div className="mood-grid">
                {MOODS.map((mood) => {
                  const song = songs.find(
                    (item) =>
                      item.genre?.toLowerCase() === mood.genre.toLowerCase(),
                  );
                  return (
                    <button
                      key={mood.genre}
                      style={{ backgroundColor: mood.color }}
                      className="mood-tile"
                      onClick={() => setGenre(mood.genre)}
                    >
                      <div>
                        <h3>{mood.genre}</h3>
                        <span>{mood.label}</span>
                      </div>
                      <img
                        src={song?.coverURL || "/default-cover.jpg"}
                        alt=""
                      />
                      <ArrowUpRight size={18} />
                    </button>
                  );
                })}
              </div>
            </section>
            <section className="new-releases">
              <div className="section-title">
                <div>
                  <span className="music-eyebrow">JUST DROPPED</span>
                  <h2>Fresh releases</h2>
                </div>
                <div className="release-navigation">
                <button className="music-icon" aria-label="Previous releases" title="Previous releases" aria-controls="fresh-release-shelf" disabled={releaseEdges.start} onClick={() => scrollReleases(-1)}>
                  <ChevronLeft size={20} />
                </button>
                <button className="music-icon" aria-label="Next releases" title="Next releases" aria-controls="fresh-release-shelf" disabled={releaseEdges.end} onClick={() => scrollReleases(1)}>
                  <ChevronRight size={20} />
                </button>
                <button
                  className="music-text-button"
                  onClick={() => {
                    setSort("latest");
                    document
                      .getElementById("music-catalog")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                >
                  View all <ArrowUpRight size={16} />
                </button>
                </div>
              </div>
              <div className="release-shelf" id="fresh-release-shelf" ref={releaseShelf} tabIndex={0} role="region" aria-label="Fresh releases">
                {loading
                  ? Array.from({ length: 5 }, (_, i) => (
                      <div key={i} className="release-skeleton" />
                    ))
                  : songs.slice(0, 6).map((song) => (
                      <article className="shelf-song" key={song.id}>
                        <button
                          className="shelf-art"
                          aria-label={`Play ${song.title}`}
                          onClick={() => play(song, songs)}
                        >
                          <Cover song={song} />
                          <span className="art-play">
                            <Play size={20} fill="currentColor" />
                          </span>
                        </button>
                        <h3>{song.title}</h3>
                        <p>{song.artist}</p>
                        <SongMetrics song={song} />
                        <SongDates song={song} />
                      </article>
                    ))}
              </div>
            </section>
          </>
        )}
        <section id="music-catalog" className="music-catalog">
          <div
            className="library-tabs"
            role="tablist"
            aria-label="Music collection"
          >
            {[
              { id: "all", label: "All music", icon: <Disc3 size={17} /> },
              { id: "saved", label: "Saved songs", icon: <Heart size={16} /> },
              {
                id: "recent",
                label: "Recently played",
                icon: <Music2 size={17} />,
              },
            ].map((item) => (
              <button
                role="tab"
                aria-selected={tab === item.id}
                aria-controls="catalog-results"
                id={`tab-${item.id}`}
                key={item.id}
                onClick={() => setTab(item.id)}
                className={tab === item.id ? "selected" : ""}
              >
                {item.icon}
                {item.label}
                {item.id === "saved" && <span>{saved.length}</span>}
              </button>
            ))}
          </div>
          <div className="genre-filters" aria-label="Filter by genre">
            {genres.map((item) => (
              <button
                key={item}
                aria-pressed={genre === item}
                className={genre === item ? "selected" : ""}
                onClick={() => setGenre(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="catalog-toolbar">
            <div>
              <h2>
                {tab === "saved"
                  ? "Saved songs"
                  : tab === "recent"
                    ? "Recently played"
                    : genre !== "All"
                      ? genre
                      : "The music library"}
              </h2>
              <span>
                {loading
                  ? "Loading music..."
                  : `${filtered.length} ${filtered.length === 1 ? "song" : "songs"}`}
              </span>
            </div>
            <div className="catalog-tools">
              <button
                disabled={!filtered.some((song) => song.audioURL)}
                className="music-primary"
                onClick={() => {
                  const first = filtered.find((song) => song.audioURL);
                  if (first) play(first);
                }}
              >
                <Play size={16} fill="currentColor" />
                <span>Play all</span>
              </button>
              {icon("Shuffle library", <Shuffle size={18} />, () => {
                const playable = filtered.filter((song) => song.audioURL);
                const shuffled = [...playable];
                for (let i = shuffled.length - 1; i > 0; i--) {
                  const j = Math.floor(Math.random() * (i + 1));
                  [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
                }
                if (shuffled[0]) play(shuffled[0], shuffled);
              })}
              <select
                aria-label="Sort songs"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                disabled={tab === "recent"}
              >
                <option value="latest">Latest added</option>
                <option value="popular">Most played</option>
                <option value="title">Title A-Z</option>
              </select>
              <div
                className="view-toggle"
                role="group"
                aria-label="Library layout"
              >
                {icon(
                  "Grid view",
                  <LayoutGrid size={17} />,
                  () => setView("grid"),
                  view === "grid",
                )}
                {icon(
                  "List view",
                  <List size={19} />,
                  () => setView("list"),
                  view === "list",
                )}
              </div>
            </div>
          </div>
          <div
            id="catalog-results"
            role="tabpanel"
            aria-labelledby={`tab-${tab}`}
          >
            {loading ? (
              <div className="catalog-grid">
                {Array.from({ length: 8 }, (_, i) => (
                  <div key={i} className="release-skeleton" />
                ))}
              </div>
            ) : error ? (
              <div className="library-empty" role="alert">
                <Music2 size={32} />
                <h3>Music will be back in a moment</h3>
                <p>{error}</p>
                <button className="music-primary" onClick={() => void load()}>
                  Try again
                </button>
              </div>
            ) : !filtered.length ? (
              <div className="library-empty">
                <Heart size={32} />
                <h3>
                  {tab === "saved"
                    ? "Your favorites belong here"
                    : tab === "recent"
                      ? "Your next listen starts here"
                      : "No songs found"}
                </h3>
                <p>
                  {tab === "saved"
                    ? "Save a song to add it to your collection."
                    : tab === "recent"
                      ? "Your listening history appears here after you play a song."
                      : "Try another artist, title, or genre."}
                </p>
                <button
                  className="music-primary"
                  onClick={() => {
                    setTab("all");
                    setGenre("All");
                    setSearch("");
                  }}
                >
                  Explore all music
                </button>
              </div>
            ) : (
              <div
                className={view === "grid" ? "catalog-grid" : "catalog-list"}
              >
                {view === "list" && (
                  <div className="song-list-heading">
                    <span>#</span>
                    <span>Title / artist</span>
                    <span>Genre</span>
                    <span>Plays</span>
                    <span />
                  </div>
                )}
                {filtered.map((song, i) => (
                  <article
                    className={`catalog-song ${active === song.id ? "active-song" : ""}`}
                    key={song.id}
                  >
                    <span className="song-number">
                      {active === song.id && playing ? (
                        <span className="tiny-equalizer">
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : (
                        String(i + 1).padStart(2, "0")
                      )}
                    </span>
                    <button
                      className="catalog-art"
                      aria-label={`Play ${song.title} by ${song.artist}`}
                      onClick={() => play(song)}
                    >
                      <Cover song={song} />
                      <span className="art-play">
                        <Play size={22} fill="currentColor" />
                      </span>
                      {active === song.id && (
                        <span className="art-current">
                          {playing ? "Now playing" : "Selected"}
                        </span>
                      )}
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
                    <span className="song-streams">{playCount(song).toLocaleString()}</span>
                    {actions(song)}
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
        {!library && trending.length > 0 && !search && (
          <section className="trending-strip">
            <div className="section-title">
              <h2>On repeat</h2>
              <Link href="/charts">
                Charts <ArrowUpRight size={16} />
              </Link>
            </div>
            <div className="trending-grid">
              {trending.map((song, i) => (
                <button key={song.id} onClick={() => play(song, trending)}>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  <Cover song={song} />
                  <div>
                    <strong>{song.title}</strong>
                    <p>{song.artist}</p>
                    <SongMetrics song={song} />
                  </div>
                  <Play size={18} />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </SiteShell>
  );
}
