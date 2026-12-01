"use client";

import { useEffect, useState } from "react";
import { playCount } from "@/lib/content-policy";

type Metrics = {
  id?: string;
  plays?: number;
  streams?: number;
  adRevenueEnabled?: boolean;
  premiumEnabled?: boolean;
};

export default function SongMetrics({ song }: { song: Metrics }) {
  const [countedPlays, setCountedPlays] = useState<number | null>(null);

  useEffect(() => {
    setCountedPlays(null);
    if (!song.id) return;
    const onCounted = (event: Event) => {
      const detail = (
        event as CustomEvent<{ songId: string; plays: number }>
      ).detail;
      if (detail?.songId === song.id && Number.isFinite(detail.plays)) {
        setCountedPlays(detail.plays);
      }
    };
    window.addEventListener("alos:play-counted", onCounted);
    return () => window.removeEventListener("alos:play-counted", onCounted);
  }, [song.id]);

  const basePlays = playCount(song);
  const totalPlays =
    countedPlays !== null ? Math.max(basePlays, countedPlays) : basePlays;

  return (
    <span className="song-metrics">
      <span className="song-play-total">
        {totalPlays.toLocaleString()} {totalPlays === 1 ? "play" : "plays"}
      </span>
      {song.premiumEnabled === true && (
        <span className="song-monetization is-monetized">HQ Master</span>
      )}
    </span>
  );
}
