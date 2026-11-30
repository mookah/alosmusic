"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
  Music2,
  AudioLines,
  FileText,
} from "lucide-react";
import {
  normalizeTrack,
  readSavedSongs,
  shareMusic,
  toggleSavedSong,
  type MusicTrack,
} from "@/lib/music-library";
import { beginPlay, trackPlay } from "@/lib/trackPlay";
import AudioVisualizer from "./AudioVisualizer";
import CoverFlow from "./CoverFlow";
import SongCommerce from "@/components/SongCommerce";

function time(seconds: number) {
  return `${Math.floor((seconds || 0) / 60)}:${String(Math.floor((seconds || 0) % 60)).padStart(2, "0")}`;
}

function shuffleTracks(tracks: MusicTrack[]) {
  const shuffled = [...tracks];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function icon(
  label: string,
  action: () => void,
  children: React.ReactNode,
  active = false,
) { return (
  <button
    type="button"
    className={`music-icon ${active ? "is-active" : ""}`}
    title={label}
    aria-label={label}
    aria-pressed={active}
    onClick={action}
  >
    {children}
  </button>
 ); }

const SPEEDS = [1, 1.25, 1.5, 0.75] as const;

export default function PremiumPlayer() {
  const pathname = usePathname();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const queueRef = useRef<MusicTrack[]>([]),
    indexRef = useRef(0);
  const countedRef = useRef(false),
    listenedRef = useRef(0),
    lastTimeRef = useRef(0);
  const modeRef = useRef({ shuffle: false, repeat: "off" });
  const speedRef = useRef(1);
  const originalQueueRef = useRef<MusicTrack[]>([]);
  const sessionRef = useRef<{
    id: string;
    generation: number;
    threshold: number;
  }>({ id: "", generation: 0, threshold: 15 });
  const trackingRetryRef = useRef(0);
  const sessionRetryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [track, setTrack] = useState<MusicTrack | null>(null);
  const [queue, setQueue] = useState<MusicTrack[]>([]);
  const [index, setIndex] = useState(0),
    [playing, setPlaying] = useState(false),
    [buffering, setBuffering] = useState(false);
  const [position, setPosition] = useState(0),
    [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85),
    [muted, setMuted] = useState(false),
    [speed, setSpeed] = useState<number>(1);
  const [shuffle, setShuffle] = useState(false),
    [repeat, setRepeat] = useState("off");
  const [expanded, setExpanded] = useState(false),
    [showQueue, setShowQueue] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [showWaveform, setShowWaveform] = useState(true);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState("");

  const start = useCallback((songs: MusicTrack[], nextIndex: number) => {
    const audio = audioRef.current,
      next = songs[nextIndex];
    if (!audio || !next?.audioURL) return;
    queueRef.current = songs;
    indexRef.current = nextIndex;
    countedRef.current = false;
    listenedRef.current = 0;
    lastTimeRef.current = 0;
    const generation = ++sessionRef.current.generation;
    sessionRef.current.id = "";
    trackingRetryRef.current = 0;
    if (sessionRetryRef.current) clearTimeout(sessionRetryRef.current);
    const beginSession = () => { void beginPlay(next.id)
      .then((session) => {
        if (sessionRef.current.generation === generation) {
          sessionRef.current.id = session.sessionId;
          sessionRef.current.threshold = session.thresholdSeconds;
        }
      })
      .catch(() => {
        if (sessionRef.current.generation === generation) {
          sessionRetryRef.current = setTimeout(beginSession, 10000);
        }
      }); };
    beginSession();
    setTrack(next);
    setQueue(songs);
    setIndex(nextIndex);
    setPosition(0);
    setDuration(0);
    setBuffering(true);
    setError("");
    audio.src = next.audioURL;
    audio.playbackRate = speedRef.current;
    audio.load();
    void audio.play().catch((err: Error) => {
      if (err.name !== "AbortError")
        setError("Playback couldn't start. Press play to try again.");
    });
    try {
      localStorage.setItem("alosmusic_active_song", next.id);
      const recent = JSON.parse(
        localStorage.getItem("alosmusic_recent_songs") || "[]",
      ) as string[];
      localStorage.setItem(
        "alosmusic_recent_songs",
        JSON.stringify(
          [next.id, ...recent.filter((id) => id !== next.id)].slice(0, 50),
        ),
      );
    } catch {
      /* Keep playback available when browser storage is full. */
    }
    window.dispatchEvent(new Event("alos:active-song-changed"));
    window.dispatchEvent(new Event("alos:library-changed"));
  }, []);
  const next = useCallback(
    (automatic = false) => {
      const songs = queueRef.current,
        current = indexRef.current;
      if (!songs.length) return;
      if (automatic && modeRef.current.repeat === "one") {
        start(songs, current);
        return;
      }
      if (
        automatic &&
        current === songs.length - 1 &&
        modeRef.current.repeat === "off"
      ) {
        setPlaying(false);
        return;
      }
      const nextIndex = (current + 1) % songs.length;
      start(songs, nextIndex);
    },
    [start],
  );
  const previous = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !queueRef.current.length) return;
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    start(
      queueRef.current,
      (indexRef.current - 1 + queueRef.current.length) %
        queueRef.current.length,
    );
  }, [start]);
  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio?.src) return;
    if (audio.paused) {
      setError("");
      void audio
        .play()
        .catch(() => setError("This audio is unavailable. Try another song."));
    } else audio.pause();
  }, []);
  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audio.volume = 0.85;
    audioRef.current = audio;
    const update = () => {
      setPosition(audio.currentTime);
      const delta = audio.currentTime - lastTimeRef.current;
      if (!audio.paused && !audio.seeking && audio.readyState >= 3 && delta > 0 && delta < 2) {
        listenedRef.current += delta / (audio.playbackRate || 1);
      }
      lastTimeRef.current = audio.currentTime;
      const current = queueRef.current[indexRef.current];
      const threshold = sessionRef.current.threshold;
      if (
        current &&
        !countedRef.current &&
        sessionRef.current.id &&
        Date.now() >= trackingRetryRef.current &&
        listenedRef.current >= threshold &&
        threshold > 0
      ) {
        countedRef.current = true;
        const generation = sessionRef.current.generation;
        void trackPlay(current.id, sessionRef.current.id, listenedRef.current)
          .then((result) => {
            if (result.counted)
              window.dispatchEvent(
                new CustomEvent("alos:play-counted", {
                  detail: { songId: current.id, plays: result.plays },
                }),
              );
            else if (
              result.reason === "unqualified" &&
              generation === sessionRef.current.generation
            ) {
              countedRef.current = false;
              trackingRetryRef.current = Date.now() + 3000;
            }
          })
          .catch(() => {
            if (generation === sessionRef.current.generation) {
              countedRef.current = false;
              trackingRetryRef.current = Date.now() + 10000;
            }
          });
      }
    };
    const metadata = () =>
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const resetTime = () => { lastTimeRef.current = audio.currentTime; };
    const onPlay = () => {
      setPlaying(true);
      setBuffering(false);
      window.dispatchEvent(
        new CustomEvent("alos:playback-state", { detail: { playing: true } }),
      );
    };
    const onPause = () => {
      setPlaying(false);
      setBuffering(false);
      window.dispatchEvent(
        new CustomEvent("alos:playback-state", { detail: { playing: false } }),
      );
    };
    const onWaiting = () => setBuffering(true);
    const onCanPlay = () => setBuffering(false);
    const ended = () => next(true);
    const failure = () => {
      setPlaying(false);
      setBuffering(false);
      setError("This audio is unavailable. Try another song.");
    };
    audio.addEventListener("timeupdate", update);
    audio.addEventListener("seeking", resetTime);
    audio.addEventListener("seeked", resetTime);
    audio.addEventListener("loadedmetadata", metadata);
    audio.addEventListener("durationchange", metadata);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("canplay", onCanPlay);
    audio.addEventListener("playing", onCanPlay);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", ended);
    audio.addEventListener("error", failure);
    return () => {
      sessionRef.current.generation++;
      if (sessionRetryRef.current) clearTimeout(sessionRetryRef.current);
      audio.removeEventListener("timeupdate", update);
      audio.removeEventListener("seeking", resetTime);
      audio.removeEventListener("seeked", resetTime);
      audio.removeEventListener("loadedmetadata", metadata);
      audio.removeEventListener("durationchange", metadata);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("canplay", onCanPlay);
      audio.removeEventListener("playing", onCanPlay);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", ended);
      audio.removeEventListener("error", failure);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
    };
  }, [next]);
  useEffect(() => {
    function play(event: Event) {
      const detail = (
        event as CustomEvent<
          MusicTrack & { queue?: MusicTrack[]; startIndex?: number }
        >
      ).detail;
      if (!detail) return;
      const songs = (detail.queue?.length ? detail.queue : [detail])
        .map(normalizeTrack)
        .filter((song) => song.audioURL);
      const requested = detail.queue?.[detail.startIndex ?? 0]?.id || detail.id;
      const found = songs.findIndex((song) => song.id === requested);
      originalQueueRef.current = songs;
      modeRef.current.shuffle = false;
      setShuffle(false);
      start(songs, found >= 0 ? found : 0);
      if (songs.length) {
        setShowQueue(false);
      }
    }
    const add = (event: Event) => {
      const song = normalizeTrack((event as CustomEvent<MusicTrack>).detail);
      if (!song.audioURL) return;
      if (!queueRef.current.length) {
        originalQueueRef.current = [song];
        start([song], 0);
        return;
      }
      const updated = [...queueRef.current, song];
      originalQueueRef.current = [...originalQueueRef.current, song];
      queueRef.current = updated;
      setQueue(updated);
    };
    const sync = () => setSaved(readSavedSongs());
    sync();
    window.addEventListener("alos:play", play);
    window.addEventListener("alos:library-changed", sync);
    window.addEventListener("alos:queue-add", add);
    return () => {
      window.removeEventListener("alos:play", play);
      window.removeEventListener("alos:library-changed", sync);
      window.removeEventListener("alos:queue-add", add);
    };
  }, [start]);
  useEffect(() => {
    speedRef.current = speed;
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = muted;
      audioRef.current.playbackRate = speed;
    }
  }, [volume, muted, speed]);
  useEffect(() => {
    modeRef.current = { shuffle, repeat };
  }, [shuffle, repeat]);
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setExpanded(false);
        setShowQueue(false);
      }
      const target = event.target as HTMLElement;
      if (
        target.closest(
          "input, textarea, select, button, a, [contenteditable=true]",
        ) ||
        !queueRef.current.length
      )
        return;
      if (event.code === "Space") {
        event.preventDefault();
        toggle();
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        next();
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        previous();
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [toggle, next, previous]);
  useEffect(() => {
    if (!track || !("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      artwork: [{ src: track.coverURL || "/default-cover.jpg" }],
    });
    navigator.mediaSession.setActionHandler("play", () => {
      void audioRef.current
        ?.play()
        .catch(() => setError("Playback unavailable"));
    });
    navigator.mediaSession.setActionHandler("pause", () =>
      audioRef.current?.pause(),
    );
    navigator.mediaSession.setActionHandler("nexttrack", () => next());
    navigator.mediaSession.setActionHandler("previoustrack", previous);
    return () => {
      for (const action of [
        "play",
        "pause",
        "nexttrack",
        "previoustrack",
      ] as MediaSessionAction[])
        navigator.mediaSession.setActionHandler(action, null);
    };
  }, [track, next, previous]);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(""), 3000);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  useEffect(() => {
    if (!expanded) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const before = document.activeElement as HTMLElement | null;
    const dialog = document.querySelector<HTMLElement>(".now-playing");
    dialog?.querySelector<HTMLElement>("button")?.focus();
    const trap = (event: KeyboardEvent) => {
      if (document.querySelector(".purchase-dialog")) return;
      if (event.key !== "Tab" || !dialog) return;
      const items = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          "button:not(:disabled), input, a[href]",
        ),
      );
      const first = items[0],
        last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      }
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener("keydown", trap);
      before?.focus();
    };
  }, [expanded]);
  useEffect(() => {
    const broadcast = () =>
      window.dispatchEvent(
        new CustomEvent("alos:player-update", {
          detail: { track, queue, index, playing, position, duration, audio: audioRef.current, expanded },
        }),
      );
    const command = (event: Event) => {
      const { action, value } = (
        event as CustomEvent<{ action: string; value?: number }>
      ).detail;
      if (action === "toggle") toggle();
      if (action === "next") next();
      if (action === "previous") previous();
      if (action === "expand" || action === "queue") {
        setExpanded(true);
        setShowQueue(action === "queue");
      }
      if (action === "seek" && audioRef.current && Number.isFinite(value)) {
        audioRef.current.currentTime = Math.max(0, Math.min(duration, value!));
        lastTimeRef.current = audioRef.current.currentTime;
      }
      if (action === "status") broadcast();
    };
    broadcast();
    window.addEventListener("alos:player-control", command);
    return () => window.removeEventListener("alos:player-control", command);
  }, [
    track,
    queue,
    index,
    playing,
    position,
    duration,
    expanded,
    toggle,
    next,
    previous,
  ]);
  if (!track || ["/auth", "/login", "/signup"].includes(pathname)) return null;
  const liked = saved.includes(track.id),
    progress = duration ? position / duration : 0;
  const toggleShuffle = () => {
    const enabled = !shuffle;
    const songs = queueRef.current;
    const current = indexRef.current;
    let updated: MusicTrack[];
    let nextIndex = current;
    if (enabled) {
      const remaining = shuffleTracks(songs.slice(current + 1));
      updated = [...songs.slice(0, current + 1), ...remaining];
    } else {
      updated = [...originalQueueRef.current];
      nextIndex = Math.max(
        0,
        updated.findIndex((song) => song.id === track.id),
      );
    }
    queueRef.current = updated;
    indexRef.current = nextIndex;
    modeRef.current.shuffle = enabled;
    setQueue(updated);
    setIndex(nextIndex);
    setShuffle(enabled);
  };
  const controls = (
    <div className="transport-controls">
      <button type="button" className={`music-icon ${shuffle ? "is-active" : ""}`} title="Shuffle" aria-label="Shuffle" aria-pressed={shuffle} onClick={toggleShuffle}><Shuffle size={18} /></button>
      <button type="button" className="music-icon" title="Previous song" aria-label="Previous song" onClick={previous}><SkipBack size={21} /></button>
      <button
        type="button"
        className="main-play"
        aria-label={buffering ? "Loading audio" : playing ? "Pause" : "Play"}
        title={buffering ? "Loading audio" : playing ? "Pause" : "Play"}
        onClick={toggle}
      >
        {buffering ? (
          <Loader2 size={22} className="animate-spin" />
        ) : playing ? (
          <Pause size={23} fill="currentColor" />
        ) : (
          <Play size={23} fill="currentColor" />
        )}
      </button>
      <button type="button" className="music-icon" title="Next song" aria-label="Next song" onClick={() => next()}><SkipForward size={21} /></button>
      {icon(
        `Repeat: ${repeat}`,
        () =>
          setRepeat(
            repeat === "off" ? "all" : repeat === "all" ? "one" : "off",
          ),
        repeat === "one" ? <Repeat1 size={18} /> : <Repeat size={18} />,
        repeat !== "off",
      )}
    </div>
  );
  const seek = (
    <div className="music-seek">
      <span>{time(position)}</span>
      <input
        aria-label="Seek"
        type="range"
        min={0}
        max={duration || 1}
        step={0.1}
        value={Math.min(position, duration || 1)}
        disabled={!duration}
        style={{
          background: `linear-gradient(to right, #60e1c1 ${progress * 100}%, #353938 ${progress * 100}%)`,
        }}
        onChange={(event) => {
          const value = Number(event.target.value);
          if (audioRef.current) audioRef.current.currentTime = value;
          lastTimeRef.current = value;
          setPosition(value);
        }}
      />
      <span>{time(duration)}</span>
    </div>
  );
  const queueView = (
    <div className="queue-content">
      <div className="queue-heading">
        <div>
          <span className="music-eyebrow">YOUR SESSION</span>
          <h2>Play queue</h2>
        </div>
        {icon("Close queue", () => setShowQueue(false), <X size={20} />)}
      </div>
      <p className="queue-label">Now playing</p>
      <div className="queue-song current">
        <img src={track.coverURL} alt="" />
        <div>
          <strong>{track.title}</strong>
          <span>{track.artist}</span>
        </div>
        <Music2 size={18} />
      </div>
      <p className="queue-label">
        Next up <span>{queue.length - index - 1} songs</span>
      </p>
      {queue.slice(index + 1).map((song, offset) => (
        <button
          className="queue-song"
          key={`${song.id}-${offset}`}
          onClick={() => start(queue, index + offset + 1)}
        >
          <span className="queue-number">{offset + 1}</span>
          <img src={song.coverURL} alt="" />
          <div>
            <strong>{song.title}</strong>
            <span>{song.artist}</span>
          </div>
          <Play size={16} />
        </button>
      ))}
      {index === queue.length - 1 && (
        <p className="queue-empty">
          You&apos;ve reached the end of this queue.
        </p>
      )}
    </div>
  );
  const cycleSpeed = () => {
    const nextIdx = (SPEEDS.indexOf(speed as (typeof SPEEDS)[number]) + 1) % SPEEDS.length;
    setSpeed(SPEEDS[nextIdx]);
  };
  const save = () => {
    toggleSavedSong(track.id);
  };
  const share = () => {
    void shareMusic(track)
      .then(setNotice)
      .catch((err: Error) => {
        if (err.name !== "AbortError")
          setNotice("Couldn't share this song. Please try again.");
      });
  };
  return (
    <>
      {notice && (
        <div className="music-toast" role="status">
          {notice}
        </div>
      )}
      {expanded && (
        <div
          className="coverflow-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) setExpanded(false);
          }}
        >
          <div
            className="now-playing coverflow-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Now playing"
          >
            <div
              className="coverflow-atmosphere"
              style={{
                backgroundImage: `url("${encodeURI(track.coverURL || "/default-cover.jpg").replace(/"/g, "%22")}")`,
              }}
              aria-hidden="true"
            />
            <header className="coverflow-header">
              <div>
                <span className="music-eyebrow">ALOSMUSIC</span>
                <p>
                  Now playing{" "}
                  <span>
                    {" "}
                    / {index + 1} of {queue.length}
                  </span>
                </p>
              </div>
              <div className="coverflow-header-actions">
                <Link
                  href={`/song/${encodeURIComponent(track.id)}`}
                  onClick={() => setExpanded(false)}
                  className="music-icon"
                  title="Song page & lyrics"
                  aria-label="Open song page and lyrics"
                >
                  <FileText size={18} />
                </Link>
                {icon("Share song", share, <Share2 size={18} />)}
                {icon(
                  "Close now playing",
                  () => setExpanded(false),
                  <X size={21} />,
                )}
              </div>
            </header>
            <CoverFlow
              queue={queue}
              index={index}
              playing={playing}
              onSelect={(selected) => start(queue, selected)}
              onToggle={toggle}
            />
            <div className="coverflow-next" aria-live="polite">
              <span className={playing ? "tiny-equalizer" : "flow-paused"}>
                {playing ? (
                  <>
                    <i />
                    <i />
                    <i />
                    <i />
                  </>
                ) : (
                  <Music2 size={15} />
                )}
              </span>
              <span>
                {queue[index + 1] ? (
                  <>
                    Up next <strong>{queue[index + 1].title}</strong>
                    <span> by {queue[index + 1].artist}</span>
                  </>
                ) : repeat !== "off" ? (
                  "Your queue will repeat"
                ) : (
                  "Last song in your queue"
                )}
              </span>
            </div>
            {showWaveform && (
              <div className="coverflow-waveform">
                <AudioVisualizer
                  key={track.id}
                  src={track.audioURL || ""}
                  songId={track.id}
                  audioRef={audioRef}
                />
              </div>
            )}
            <div className="coverflow-shopping">
              <SongCommerce song={track} />
            </div>
            <footer className="coverflow-console">
              <div className="coverflow-transport">{controls}</div>
              <div className="coverflow-current-track">
                <img
                  src={track.coverURL}
                  alt=""
                  onError={(event) => {
                    if (!event.currentTarget.src.endsWith("/default-cover.jpg"))
                      event.currentTarget.src = "/default-cover.jpg";
                  }}
                />
                <div>
                  <h1 title={track.title}>{track.title}</h1>
                  <p title={track.artist}>{track.artist}</p>
                  {seek}
                </div>
              </div>
              <div className="coverflow-tools">
                <button
                  type="button"
                  onClick={cycleSpeed}
                  className={`player-speed-btn ${speed !== 1 ? "is-active" : ""}`}
                  title="Playback speed"
                  aria-label={`Playback speed ${speed}x`}
                >
                  {speed}x
                </button>
                {icon(
                  liked ? "Remove from saved songs" : "Save song",
                  save,
                  <Heart size={18} fill={liked ? "currentColor" : "none"} />,
                  liked,
                )}
                {icon(
                  "Audio visualization",
                  () => setShowWaveform(!showWaveform),
                  <AudioLines size={19} />,
                  showWaveform,
                )}
                {icon(
                  "Play queue",
                  () => setShowQueue(!showQueue),
                  <ListMusic size={20} />,
                  showQueue,
                )}
                <div className="coverflow-volume">
                  {icon(
                    muted ? "Unmute" : "Mute",
                    () => setMuted(!muted),
                    muted || volume === 0 ? (
                      <VolumeX size={19} />
                    ) : (
                      <Volume2 size={19} />
                    ),
                  )}
                  <input
                    type="range"
                    aria-label="Volume"
                    min={0}
                    max={1}
                    step={0.01}
                    value={muted ? 0 : volume}
                    onChange={(event) => {
                      setVolume(Number(event.target.value));
                      setMuted(false);
                    }}
                  />
                </div>
              </div>
            </footer>
            {error && (
              <p role="alert" className="player-error coverflow-error">
                {error}
              </p>
            )}
            {showQueue && (
              <aside className="coverflow-queue">{queueView}</aside>
            )}
          </div>
        </div>
      )}
      {!expanded && showQueue && (
        <>
          <button
            className="queue-scrim"
            aria-label="Dismiss queue"
            onClick={() => setShowQueue(false)}
          />
          <aside className="floating-queue">{queueView}</aside>
        </>
      )}
      <section
        className="premium-player"
        aria-label="Music player"
        hidden={expanded}
      >
        <div className="player-progress-rail" aria-hidden="true">
          <div
            className="player-progress-fill"
            style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
          />
        </div>
        {error && (
          <div className="player-error" role="alert">
            {error}
          </div>
        )}
        <div className="player-track">
          <button
            className="player-art-button"
            aria-label="Open now playing"
            title="Open now playing"
            onClick={() => setExpanded(true)}
          >
            <img
              src={track.coverURL}
              alt=""
              onError={(e) => {
                e.currentTarget.src = "/default-cover.jpg";
              }}
            />
          </button>
          <button
            className="player-track-text"
            onClick={() => setExpanded(true)}
          >
            <strong>{track.title}</strong>
            <span>{track.artist}</span>
          </button>
          <div className="player-save">
            {icon(
              liked ? "Remove from saved songs" : "Save song",
              save,
              <Heart size={18} fill={liked ? "currentColor" : "none"} />,
              liked,
            )}
          </div>
        </div>
        <div className="player-center">
          {controls}
          {seek}
        </div>
        <div className="player-tools">
          <button
            type="button"
            onClick={cycleSpeed}
            className={`player-speed-btn ${speed !== 1 ? "is-active" : ""}`}
            title="Playback speed"
            aria-label={`Playback speed ${speed}x`}
          >
            {speed}x
          </button>
          {icon("Share song", share, <Share2 size={17} />)}
          {icon(
            "Play queue",
            () => setShowQueue(!showQueue),
            <ListMusic size={20} />,
            showQueue,
          )}
          <div className="player-volume">
            {icon(
              muted ? "Unmute" : "Mute",
              () => setMuted(!muted),
              muted || volume === 0 ? (
                <VolumeX size={19} />
              ) : (
                <Volume2 size={19} />
              ),
            )}
            <input
              type="range"
              aria-label="Volume"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => {
                setVolume(Number(e.target.value));
                setMuted(false);
              }}
            />
          </div>
          {icon(
            "Open now playing",
            () => setExpanded(true),
            <Maximize2 size={18} />,
          )}
        </div>
        <div className="mobile-player-controls">
          <button type="button" className="music-icon" title={buffering ? "Loading" : playing ? "Pause" : "Play"} aria-label={buffering ? "Loading" : playing ? "Pause" : "Play"} onClick={toggle}>{buffering ? <Loader2 size={21} className="animate-spin" /> : playing ? <Pause size={23} /> : <Play size={23} />}</button>
          <button type="button" className="music-icon" title="Next song" aria-label="Next song" onClick={() => next()}><SkipForward size={21} /></button>
        </div>
      </section>
    </>
  );
}
