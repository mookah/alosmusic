"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { MusicTrack } from "@/lib/music-library";
import SongMetrics from "@/components/SongMetrics";

const coverColors = new Map<string, string>();
const defaultGlow = "96, 225, 193";

export default function CoverFlow({
  queue,
  index,
  playing,
  onSelect,
  onToggle,
}: {
  queue: MusicTrack[];
  index: number;
  playing: boolean;
  onSelect: (index: number) => void;
  onToggle: () => void;
}) {
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const cover = queue[index]?.coverURL || "/default-cover.jpg";
  const [glow, setGlow] = useState<{ cover: string; color: string } | null>(null);
  useEffect(() => {
    const cached = coverColors.get(cover);
    if (cached) {
      setGlow({ cover, color: cached });
      return;
    }
    // Only sample pixels on same-origin artwork so cross-origin Firebase Storage
    // images without CORS headers never trigger console errors or cache-poison
    // visible <img> elements on mobile browsers.
    let sameOrigin = false;
    try {
      sameOrigin =
        new URL(cover, window.location.origin).origin ===
        window.location.origin;
    } catch {
      sameOrigin = false;
    }
    if (!sameOrigin) {
      setGlow({ cover, color: defaultGlow });
      return;
    }
    let cancelled = false;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 24;
        const context = canvas.getContext("2d");
        if (!context) return;
        context.drawImage(image, 0, 0, 24, 24);
        const pixels = context.getImageData(0, 0, 24, 24).data;
        const palette = new Map<string, { r: number; g: number; b: number; weight: number }>();
        // Group similar pixels, favoring saturated colors over dark backgrounds.
        for (let i = 0; i < pixels.length; i += 4) {
          const [r, g, b, alpha] = pixels.slice(i, i + 4);
          const max = Math.max(r, g, b), min = Math.min(r, g, b);
          if (alpha < 128 || max < 35 || min > 235) continue;
          const weight = 0.15 + (max - min) / max;
          const key = `${r >> 5},${g >> 5},${b >> 5}`;
          const group = palette.get(key) || { r: 0, g: 0, b: 0, weight: 0 };
          group.r += r * weight;
          group.g += g * weight;
          group.b += b * weight;
          group.weight += weight;
          palette.set(key, group);
        }
        const dominant = [...palette.values()].sort((a, b) => b.weight - a.weight)[0];
        if (!dominant) return;
        const rgb = [dominant.r, dominant.g, dominant.b].map((value) => value / dominant.weight);
        const boost = Math.max(1, 210 / Math.max(...rgb));
        const color = rgb.map((value) => Math.min(255, Math.round(value * boost))).join(", ");
        coverColors.set(cover, color);
        setGlow({ cover, color });
      } catch {
        // Restricted cover images keep the default glow without affecting artwork.
      }
    };
    image.src = cover;
    return () => { cancelled = true; image.onload = null; };
  }, [cover]);
  return (
    <div
      className="coverflow-stage"
      role="group"
      aria-label="Album cover queue"
      onPointerDown={(event) => {
        gesture.current = { x: event.clientX, y: event.clientY };
        swiped.current = false;
      }}
      onPointerUp={(event) => {
        const origin = gesture.current;
        gesture.current = null;
        if (!origin) return;
        const dx = event.clientX - origin.x,
          dy = event.clientY - origin.y;
        if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy)) return;
        swiped.current = true;
        const target = index + (dx < 0 ? 1 : -1);
        if (target >= 0 && target < queue.length) onSelect(target);
      }}
      onPointerCancel={() => {
        gesture.current = null;
      }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        event.stopPropagation();
        const target = index + (event.key === "ArrowRight" ? 1 : -1);
        if (target >= 0 && target < queue.length) onSelect(target);
      }}
    >
      {queue.map((song, songIndex) => {
        const offset = songIndex - index,
          depth = Math.abs(offset),
          current = offset === 0;
        const visible = depth <= 2;
        return (
          <button
            type="button"
            key={`${song.id}-${songIndex}`}
            className={`flow-cover ${current ? "flow-current" : ""} ${current && playing ? "flow-playing" : ""}`}
            data-side={Math.sign(offset)}
            style={
              {
                "--flow-offset": Math.max(-3, Math.min(3, offset)),
                "--flow-scale": current ? 1 : depth === 1 ? 0.84 : 0.69,
                "--flow-angle": `${offset === 0 ? 0 : Math.sign(offset) * -32}deg`,
                "--cover-glow": glow?.cover === cover ? glow.color : defaultGlow,
                zIndex: 10 - Math.min(depth, 5),
                opacity: visible ? 1 : 0,
                visibility: visible ? "visible" : "hidden",
              } as CSSProperties
            }
            tabIndex={visible ? 0 : -1}
            aria-hidden={!visible}
            aria-current={current ? "true" : undefined}
            aria-label={
              current
                ? `${playing ? "Pause" : "Play"} ${song.title}`
                : `${offset > 0 ? `Next ${offset}` : `Previous ${depth}`}: ${song.title} by ${song.artist}`
            }
            onClick={() => {
              if (swiped.current) {
                swiped.current = false;
                return;
              }
              if (current) onToggle();
              else onSelect(songIndex);
            }}
          >
            <img
              draggable={false}
              src={song.coverURL || "/default-cover.jpg"}
              alt={`${song.title} cover art`}
              onError={(event) => {
                if (!event.currentTarget.src.endsWith("/default-cover.jpg"))
                  event.currentTarget.src = "/default-cover.jpg";
              }}
            />
            <span className="flow-caption">
              <span className="flow-order">
                {current
                  ? playing
                    ? "NOW PLAYING"
                    : "SELECTED"
                  : offset > 0
                    ? `UP NEXT ${offset > 1 ? ` / ${offset}` : ""}`
                    : "PREVIOUS"}
              </span>
              <strong title={song.title}>{song.title}</strong>
              <span title={song.artist}>{song.artist}</span>
              {visible && <SongMetrics song={song} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
