import { services } from "@/lib/server-services";
import { playCount, publishable } from "@/lib/content-policy";
import { normalizeTrack, type MusicTrack } from "@/lib/music-library";

export const SITE_NAME = "ALOSMusic";
export const SITE_TAGLINE =
  "Africa's Leading Gospel Music Streaming & Creator Platform";
export const SITE_DESCRIPTION =
  "Stream uplifting African gospel music, discover independent gospel artists across Zambia, Nigeria, Kenya, Ghana, South Africa and beyond, buy lossless masters via Card & Mobile Money, and support creators directly on ALOSMusic.";

export function getSiteUrl() {
  const raw =
    process.env.SITE_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://www.alosmusic.com";
  return raw.replace(/\/$/, "");
}

export type ServerSong = MusicTrack & {
  uid?: string;
  country?: string;
  releaseType?: string;
  mood?: string;
  rightsOwner?: string;
  lyrics?: string;
  audioQuality?: {
    durationSeconds?: number;
    label?: string;
  };
};

export type ServerArtist = {
  id: string;
  stageName?: string;
  name?: string;
  fullName?: string;
  genre?: string;
  location?: string;
  bio?: string;
  photoURL?: string;
  coverURL?: string;
  verified?: boolean;
};

export function songDateSeconds(value: unknown): number | undefined {
  const serialized = serializeTimestamp(value);
  if (serialized?.seconds) return serialized.seconds;
  if (typeof value === "number" && Number.isFinite(value)) {
    return value > 1e12 ? Math.floor(value / 1000) : Math.floor(value);
  }
  if (typeof value === "string") {
    const ms = Date.parse(value);
    if (!Number.isNaN(ms)) return Math.floor(ms / 1000);
  }
  return undefined;
}

function serializeTimestamp(value: unknown): { seconds?: number } | undefined {
  if (!value || typeof value !== "object") return undefined;
  const candidate = value as { seconds?: number; _seconds?: number };
  if (typeof candidate.seconds === "number")
    return { seconds: candidate.seconds };
  if (typeof candidate._seconds === "number")
    return { seconds: candidate._seconds };
  return undefined;
}

function toServerSong(id: string, raw: Record<string, unknown>): ServerSong {
  const normalized = normalizeTrack({
    id,
    title: String(raw.title || "Untitled"),
    artist: String(raw.artist || "Unknown artist"),
    genre: typeof raw.genre === "string" ? raw.genre : "Gospel",
    coverURL: typeof raw.coverURL === "string" ? raw.coverURL : undefined,
    coverUrl: typeof raw.coverUrl === "string" ? raw.coverUrl : undefined,
    audioURL: typeof raw.audioURL === "string" ? raw.audioURL : undefined,
    audioUrl: typeof raw.audioUrl === "string" ? raw.audioUrl : undefined,
    streams: typeof raw.streams === "number" ? raw.streams : 0,
    plays: typeof raw.plays === "number" ? raw.plays : 0,
    approved: typeof raw.approved === "boolean" ? raw.approved : undefined,
    status: typeof raw.status === "string" ? raw.status : undefined,
    allowDownloads:
      typeof raw.allowDownloads === "boolean" ? raw.allowDownloads : true,
    contentCategory:
      typeof raw.contentCategory === "string" ? raw.contentCategory : undefined,
    copyrightStatus:
      typeof raw.copyrightStatus === "string" ? raw.copyrightStatus : undefined,
    premiumEnabled: Boolean(raw.premiumEnabled),
    monetizationEnabled: Boolean(raw.monetizationEnabled),
    adRevenueEnabled: Boolean(raw.adRevenueEnabled),
    priceMinor: typeof raw.priceMinor === "number" ? raw.priceMinor : 0,
    currency: typeof raw.currency === "string" ? raw.currency : "ZMW",
    premiumQualityLabel:
      typeof raw.premiumQualityLabel === "string"
        ? raw.premiumQualityLabel
        : undefined,
    createdAt: serializeTimestamp(raw.createdAt),
    uploadedAt: serializeTimestamp(raw.uploadedAt),
    publishedAt: serializeTimestamp(raw.publishedAt),
    releaseDate:
      typeof raw.releaseDate === "string" ? raw.releaseDate : undefined,
  });

  const audioQualityRaw =
    raw.audioQuality && typeof raw.audioQuality === "object"
      ? (raw.audioQuality as { durationSeconds?: number; label?: string })
      : undefined;

  return {
    ...normalized,
    uid: typeof raw.uid === "string" ? raw.uid : undefined,
    country: typeof raw.country === "string" ? raw.country : undefined,
    releaseType:
      typeof raw.releaseType === "string" ? raw.releaseType : undefined,
    mood: typeof raw.mood === "string" ? raw.mood : undefined,
    rightsOwner:
      typeof raw.rightsOwner === "string" ? raw.rightsOwner : undefined,
    audioQuality: audioQualityRaw
      ? {
          durationSeconds:
            typeof audioQualityRaw.durationSeconds === "number"
              ? audioQualityRaw.durationSeconds
              : undefined,
          label:
            typeof audioQualityRaw.label === "string"
              ? audioQualityRaw.label
              : undefined,
        }
      : undefined,
  };
}

export async function getPublishedSongsForServer(
  limitCount = 150,
): Promise<ServerSong[]> {
  try {
    const { db } = services();
    const snapshot = await db
      .collection("songs")
      .orderBy("createdAt", "desc")
      .limit(limitCount)
      .get();

    return snapshot.docs
      .filter((doc) => publishable(doc.data()))
      .map((doc) => toServerSong(doc.id, doc.data()));
  } catch {
    return [];
  }
}

export async function getSongByIdForServer(
  songId: string,
): Promise<ServerSong | null> {
  if (!/^[\w-]{1,160}$/.test(songId)) return null;
  try {
    const { db } = services();
    const snap = await db.collection("songs").doc(songId).get();
    if (!snap.exists) return null;
    const raw = snap.data()!;
    if (!publishable(raw)) return null;

    const song = toServerSong(snap.id, raw);

    // Fetch public lyrics safely from releaseAssets (never exposing payout/master fields).
    try {
      const assetSnap = await db.collection("releaseAssets").doc(songId).get();
      const lyrics = assetSnap.data()?.lyrics;
      if (typeof lyrics === "string" && lyrics.trim()) {
        song.lyrics = lyrics.trim();
      }
    } catch {
      /* Optional lyrics lookup */
    }

    return song;
  } catch {
    return null;
  }
}

export async function getArtistByIdForServer(
  artistId: string,
): Promise<{ artist: ServerArtist | null; songs: ServerSong[] }> {
  if (!/^[\w-]{1,160}$/.test(artistId)) return { artist: null, songs: [] };
  try {
    const { db } = services();
    const [artistSnap, songsByUid] = await Promise.all([
      db.collection("artists").doc(artistId).get(),
      db.collection("songs").where("uid", "==", artistId).limit(50).get(),
    ]);

    const songs = songsByUid.docs
      .filter((doc) => publishable(doc.data()))
      .map((doc) => toServerSong(doc.id, doc.data()));

    let artist: ServerArtist | null = null;
    if (artistSnap.exists) {
      const data = artistSnap.data()!;
      artist = {
        id: artistSnap.id,
        stageName:
          typeof data.stageName === "string" ? data.stageName : undefined,
        name: typeof data.name === "string" ? data.name : undefined,
        fullName:
          typeof data.fullName === "string" ? data.fullName : undefined,
        genre: typeof data.genre === "string" ? data.genre : "Gospel",
        location:
          typeof data.location === "string" ? data.location : undefined,
        bio: typeof data.bio === "string" ? data.bio : undefined,
        photoURL:
          typeof data.photoURL === "string" ? data.photoURL : undefined,
        coverURL:
          typeof data.coverURL === "string" ? data.coverURL : undefined,
        verified: Boolean(data.verified || data.isVerified),
      };
    } else if (songs.length > 0) {
      artist = {
        id: artistId,
        stageName: songs[0].artist,
        genre: songs[0].genre || "Gospel",
        photoURL: songs[0].coverURL,
      };
    }

    return { artist, songs };
  } catch {
    return { artist: null, songs: [] };
  }
}

export function absoluteImageUrl(url?: string) {
  const site = getSiteUrl();
  if (!url) return `${site}/default-cover.jpg`;
  if (/^https?:\/\//i.test(url)) return url;
  return `${site}${url.startsWith("/") ? url : `/${url}`}`;
}

export function isoDuration(seconds?: number) {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return undefined;
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `PT${mins}M${secs}S`;
}

export function websiteJsonLd() {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: SITE_NAME,
        url: siteUrl,
        logo: `${siteUrl}/icon-512.png`,
        email: "info@alosmusic.com",
        description: SITE_DESCRIPTION,
      },
      {
        "@type": "WebSite",
        name: SITE_NAME,
        url: siteUrl,
        description: SITE_DESCRIPTION,
        potentialAction: {
          "@type": "SearchAction",
          target: `${siteUrl}/browse?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}

export function songJsonLd(song: ServerSong) {
  const siteUrl = getSiteUrl();
  const url = `${siteUrl}/song/${encodeURIComponent(song.id)}`;
  const publishedSecs =
    songDateSeconds(song.publishedAt) || songDateSeconds(song.createdAt);
  const datePublished =
    song.releaseDate ||
    (publishedSecs
      ? new Date(publishedSecs * 1000).toISOString().slice(0, 10)
      : undefined);

  return {
    "@context": "https://schema.org",
    "@type": "MusicRecording",
    name: song.title,
    url,
    image: absoluteImageUrl(song.coverURL),
    genre: song.genre || "Gospel",
    ...(datePublished ? { datePublished } : {}),
    ...(isoDuration(song.audioQuality?.durationSeconds)
      ? { duration: isoDuration(song.audioQuality?.durationSeconds) }
      : {}),
    byArtist: {
      "@type": "MusicGroup",
      name: song.artist,
      ...(song.uid
        ? { url: `${siteUrl}/artist/${encodeURIComponent(song.uid)}` }
        : {}),
    },
    interactionStatistic: {
      "@type": "InteractionCounter",
      interactionType: "https://schema.org/ListenAction",
      userInteractionCount: playCount(song),
    },
    ...(song.premiumEnabled && song.priceMinor && song.priceMinor > 0
      ? {
          offers: {
            "@type": "Offer",
            price: (song.priceMinor / 100).toFixed(2),
            priceCurrency: song.currency || "ZMW",
            availability: "https://schema.org/InStock",
            url,
          },
        }
      : {}),
  };
}

export function artistJsonLd(artist: ServerArtist, songs: ServerSong[]) {
  const siteUrl = getSiteUrl();
  const displayName =
    artist.stageName || artist.name || artist.fullName || "Gospel Artist";
  return {
    "@context": "https://schema.org",
    "@type": "MusicGroup",
    name: displayName,
    url: `${siteUrl}/artist/${encodeURIComponent(artist.id)}`,
    image: absoluteImageUrl(artist.photoURL || artist.coverURL),
    genre: artist.genre || "Gospel",
    ...(artist.bio ? { description: artist.bio } : {}),
    track: songs.slice(0, 15).map((song) => ({
      "@type": "MusicRecording",
      name: song.title,
      url: `${siteUrl}/song/${encodeURIComponent(song.id)}`,
    })),
  };
}
