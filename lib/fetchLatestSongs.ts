import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
} from "firebase/firestore";
import { db } from "@/lib/firebase-client";
import { publishable } from "./content-policy";

export type SongDoc = {
  id: string;
  title: string;
  artist: string;
  genre?: string;
  country?: string;
  audioUrl: string;
  audioURL?: string;
  coverUrl?: string;
  coverURL?: string;
  plays: number;
  streams?: number;
  adRevenueEnabled?: boolean;
  premiumEnabled?: boolean;
  allowDownloads?: boolean;
  createdAt?: any;
};

export async function fetchLatestSongs(max = 60): Promise<SongDoc[]> {
  try {
    const q = query(
      collection(db, "songs"),
      orderBy("createdAt", "desc"),
      limit(max)
    );

    const snap = await getDocs(q);

    return snap.docs
      .filter((doc) => publishable(doc.data()))
      .map((d) => {
        const data = d.data() as any;
        const audioUrl = data.audioUrl || data.audioURL || "";
        const coverUrl = data.coverUrl || data.coverURL || "";

        return {
          id: d.id,
          title: data.title || "Untitled",
          artist: data.artist || "Unknown Artist",
          genre: data.genre || "",
          country: data.country || "",
          audioUrl,
          audioURL: audioUrl,
          coverUrl,
          coverURL: coverUrl,
          plays: typeof data.plays === "number" ? data.plays : 0,
          streams: typeof data.streams === "number" ? data.streams : 0,
          adRevenueEnabled: data.adRevenueEnabled === true,
          premiumEnabled: data.premiumEnabled === true,
          allowDownloads: data.allowDownloads,
          createdAt: data.createdAt || null,
        } as SongDoc;
      })
      .filter((s) => !!s.audioUrl);
  } catch (error) {
    console.error("fetchLatestSongs error:", error);
    return [];
  }
}
