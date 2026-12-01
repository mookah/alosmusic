"use client";
import { useEffect, useState } from "react";
import {
  Heart,
  ListMusic,
  Maximize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from "lucide-react";
import {
  playMusic,
  toggleSavedSong,
  type MusicTrack,
} from "@/lib/music-library";
import CoverFlow from "./CoverFlow";
import AudioVisualizer from "./AudioVisualizer";
import SongCommerce from "@/components/SongCommerce";
type Status = {
  track: MusicTrack | null;
  queue: MusicTrack[];
  index: number;
  playing: boolean;
  position: number;
  duration: number;
  audio: HTMLAudioElement | null;
  expanded: boolean;
};
export default function HomeHero({ songs }: { songs: MusicTrack[] }) {
  const [status, setStatus] = useState<Status | null>(null);
  useEffect(() => {
    const update = (event: Event) =>
      setStatus((event as CustomEvent<Status>).detail);
    window.addEventListener("alos:player-update", update);
    window.dispatchEvent(
      new CustomEvent("alos:player-control", { detail: { action: "status" } }),
    );
    return () => window.removeEventListener("alos:player-update", update);
  }, []);
  const queue = status?.track
    ? status.queue
    : songs.filter((song) => song.audioURL);
  const index = status?.track
    ? status.index
    : Math.min(2, Math.max(0, queue.length - 1));
  const track = queue[index];
  const control = (action: string, value?: number) =>
    window.dispatchEvent(
      new CustomEvent("alos:player-control", { detail: { action, value } }),
    );
  const select = (selected: number) => playMusic(queue[selected], queue);
  const toggle = () => {
    if (status?.track) control("toggle");
    else if (track) select(index);
  };
  return (
    <section className="home-music-hero" aria-label="Featured gospel player">
      <header>
        <div className="flex items-center gap-3.5">
          <div className="hidden h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-black/70 p-1 shadow-[0_0_24px_rgba(96,225,193,0.2)] sm:flex">
            <img
              src="/logo.png"
              alt="ALOSMusic logo"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <span className="music-eyebrow">
              GOSPEL MUSIC. INDEPENDENT VOICES.
            </span>
            <h1>ALOSMUSIC</h1>
          </div>
        </div>
        <button
          className="music-icon"
          title="Expand player"
          aria-label="Expand player"
          disabled={!track}
          onClick={() => {
            if (!status?.track && track) select(index);
            control("expand");
          }}
        >
          <Maximize2 size={19} />
        </button>
      </header>
      {!track ? (
        <div className="hero-loading">
          <img src="/default-cover.jpg" alt="ALOSMUSIC" />
          <p>Your gospel listening session starts here.</p>
        </div>
      ) : (
        <>
          <CoverFlow
            queue={queue}
            index={index}
            playing={Boolean(status?.playing)}
            onSelect={select}
            onToggle={toggle}
          />
          {status?.track && !status.expanded && (
            <AudioVisualizer key={status.track.id} audio={status.audio} src={status.track.audioURL || ""} songId={status.track.id} />
          )}
          <div className="hero-player-console">
            <div className="hero-transport">
              <button
                className="music-icon"
                title="Previous song"
                aria-label="Previous song"
                onClick={() =>
                  status?.track
                    ? control("previous")
                    : select(Math.max(0, index - 1))
                }
              >
                <SkipBack size={21} />
              </button>
              <button
                className="main-play"
                aria-label={status?.playing ? "Pause" : "Play featured song"}
                onClick={toggle}
              >
                {status?.playing ? (
                  <Pause size={23} />
                ) : (
                  <Play size={23} fill="currentColor" />
                )}
              </button>
              <button
                className="music-icon"
                title="Next song"
                aria-label="Next song"
                onClick={() =>
                  status?.track
                    ? control("next")
                    : select((index + 1) % queue.length)
                }
              >
                <SkipForward size={21} />
              </button>
            </div>
            <div className="hero-track-meta">
              <strong>{track.title}</strong>
              <span>{track.artist}</span>
              <input
                type="range"
                aria-label="Seek featured song"
                min={0}
                max={status?.duration || 1}
                step={0.1}
                value={Math.min(status?.position || 0, status?.duration || 1)}
                disabled={!status?.duration}
                onChange={(event) =>
                  control("seek", Number(event.target.value))
                }
              />
            </div>
            <SongCommerce song={track} />
            <button
              className="music-icon"
              title="Save song"
              aria-label="Save featured song"
              onClick={() => toggleSavedSong(track.id)}
            >
              <Heart size={18} />
            </button>
            <button
              className="music-icon"
              title="Play queue"
              aria-label="Featured play queue"
              onClick={() => {
                if (!status?.track) select(index);
                control("queue");
              }}
            >
              <ListMusic size={21} />
            </button>
          </div>
          <p className="hero-next">
            {queue[index + 1] ? (
              <>
                Up next <strong>{queue[index + 1].title}</strong> /{" "}
                {queue[index + 1].artist}
              </>
            ) : (
              "Gospel music, on your terms."
            )}
          </p>
        </>
      )}
    </section>
  );
}
