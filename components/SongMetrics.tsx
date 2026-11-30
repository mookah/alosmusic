"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase-client";
import { playCount } from "@/lib/content-policy";

type Metrics = {
  id?: string;
  plays?: number;
  streams?: number;
  adRevenueEnabled?: boolean;
  premiumEnabled?: boolean;
};

export default function SongMetrics({ song }: { song: Metrics }) {
  const [live, setLive] = useState<Metrics | null>(null);
  useEffect(() => {
    setLive(null);
    if (!song.id) return;
    const counted = (event: Event) => {
      const detail = (event as CustomEvent<{ songId: string; plays: number }>).detail;
      if (detail?.songId === song.id && Number.isFinite(detail.plays)) {
        setLive((previous) => ({ ...previous, plays: detail.plays, streams: detail.plays }));
      }
    };
    window.addEventListener("alos:play-counted", counted);
    const unsubscribe = onSnapshot(doc(db, "songs", song.id), (snapshot) => {
      if (snapshot.exists()) setLive({ ...snapshot.data(), id: snapshot.id });
    }, () => {});
    return () => {
      unsubscribe();
      window.removeEventListener("alos:play-counted", counted);
    };
  }, [song.id]);
  const metrics = { ...song, ...live };
  const monetized = metrics.adRevenueEnabled === true || metrics.premiumEnabled === true;
  return (
    <span className="song-metrics">
      <span className="song-play-total">{playCount(metrics).toLocaleString()} plays</span>
      <span className={`song-monetization ${monetized ? "is-monetized" : ""}`}>
        {monetized ? "Monetized" : "Not monetized"}
      </span>
    </span>
  );
}
