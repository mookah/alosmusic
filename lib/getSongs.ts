import { collection, getDocs, orderBy, query, where, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Track } from "@/lib/playerStore";
import { publishable } from "./content-policy";

export async function getApprovedSongs(max = 12): Promise<Track[]> {
  const q = query(
    collection(db, "songs"),
    where("approved", "==", true),
    orderBy("createdAt", "desc"),
    limit(max)
  );

  const snap = await getDocs(q);

  return snap.docs.filter((doc) => publishable(doc.data())).map((doc) => {
    const data = doc.data();
    const audioUrl = data.audioUrl || data.audioURL || "";
    const coverUrl = data.coverUrl || data.coverURL || "";

      return {
        id: doc.id,
        title: data.title || "Untitled Song",
        artist: data.artist || "Unknown Artist",
        genre: data.genre || "Gospel",
        audioUrl,
        audioURL: audioUrl,
        coverUrl,
        coverURL: coverUrl,
        allowDownloads: data.allowDownloads,
        adRevenueEnabled: data.adRevenueEnabled === true,
        premiumEnabled: data.premiumEnabled === true,
        plays: typeof data.plays === "number" ? data.plays : 0,
        streams: typeof data.streams === "number" ? data.streams : 0,
      };
  });
}

export async function getTrendingSongs(max = 12): Promise<Track[]> {
  const q = query(
    collection(db, "songs"),
    where("approved", "==", true),
    orderBy("plays", "desc"),
    limit(max)
  );

  const snap = await getDocs(q);

  return snap.docs.filter((doc) => publishable(doc.data())).map((doc) => {
    const data = doc.data();
    const audioUrl = data.audioUrl || data.audioURL || "";
    const coverUrl = data.coverUrl || data.coverURL || "";

      return {
        id: doc.id,
        title: data.title || "Untitled Song",
        artist: data.artist || "Unknown Artist",
        genre: data.genre || "Gospel",
        audioUrl,
        audioURL: audioUrl,
        coverUrl,
        coverURL: coverUrl,
        allowDownloads: data.allowDownloads,
        adRevenueEnabled: data.adRevenueEnabled === true,
        premiumEnabled: data.premiumEnabled === true,
        plays: typeof data.plays === "number" ? data.plays : 0,
        streams: typeof data.streams === "number" ? data.streams : 0,
      };
  });
}
