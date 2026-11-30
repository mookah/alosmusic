import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import type { SongDate } from "./song-dates";

export type MusicTrack = {
  id: string;
  title: string;
  artist: string;
  genre?: string;
  coverURL?: string;
  coverUrl?: string;
  audioURL?: string;
  audioUrl?: string;
  streams?: number;
  plays?: number;
  approved?: boolean;
  status?: string;
  allowDownloads?: boolean;
  contentCategory?: string;
  copyrightStatus?: string;
  premiumEnabled?: boolean;
  monetizationEnabled?: boolean;
  adRevenueEnabled?: boolean;
  priceMinor?: number;
  currency?: string;
  premiumQualityLabel?: string;
  createdAt?: { seconds?: number };
  uploadedAt?: SongDate;
  publishedAt?: SongDate;
  releaseDate?: string;
};

export function normalizeTrack(song: MusicTrack): MusicTrack {
  return {
    ...song,
    title: song.title || "Untitled",
    artist: song.artist || "Unknown artist",
    coverURL: song.coverURL || song.coverUrl || "/default-cover.jpg",
    audioURL: song.audioURL || song.audioUrl || "",
  };
}

export function playMusic(song: MusicTrack, songs: MusicTrack[] = [song]) {
  const queue = songs.map(normalizeTrack).filter((item) => item.audioURL);
  const startIndex = queue.findIndex((item) => item.id === song.id);
  if (startIndex < 0) return;
  window.dispatchEvent(
    new CustomEvent("alos:play", {
      detail: { ...queue[startIndex], queue, startIndex },
    }),
  );
}

export async function shareMusic(song: MusicTrack) {
  const url = `${window.location.origin}/song/${encodeURIComponent(song.id)}`;
  if (navigator.share) {
    await navigator.share({
      title: `${song.title} by ${song.artist}`,
      text: `Listen to ${song.title} by ${song.artist} on ALOSMUSIC`,
      url,
    });
    return "Shared";
  }
  await navigator.clipboard.writeText(url);
  return "Song link copied";
}

export function readSavedSongs(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem("alosmusic_saved_songs") || "[]",
    );
    return Array.isArray(value)
      ? value.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

export function toggleSavedSong(id: string) {
  const saved = readSavedSongs();
  const isAdding = !saved.includes(id);
  const next = isAdding
    ? [...saved, id]
    : saved.filter((item) => item !== id);
  try {
    localStorage.setItem("alosmusic_saved_songs", JSON.stringify(next));
  } catch {
    /* Ignore storage quota errors */
  }
  window.dispatchEvent(new Event("alos:library-changed"));

  // Mirror saved state to Firestore when signed in so libraries sync across devices.
  const user = auth.currentUser;
  if (user && /^[\w-]{1,160}$/.test(id)) {
    const likeRef = doc(db, "users", user.uid, "likes", id);
    if (isAdding) {
      void setDoc(likeRef, {
        songId: id,
        savedAt: serverTimestamp(),
      }).catch(() => {});
    } else {
      void deleteDoc(likeRef).catch(() => {});
    }
  }

  return isAdding;
}

export async function syncSavedSongsFromCloud(uid: string) {
  if (!uid) return;
  try {
    const snap = await getDocs(collection(db, "users", uid, "likes"));
    const cloudIds = snap.docs.map((d) => d.id);
    if (!cloudIds.length) return;
    const merged = [...new Set([...readSavedSongs(), ...cloudIds])];
    localStorage.setItem("alosmusic_saved_songs", JSON.stringify(merged));
    window.dispatchEvent(new Event("alos:library-changed"));
  } catch {
    /* Non-fatal: keep local saved songs if cloud likes fail to load */
  }
}
