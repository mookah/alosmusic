// lib/uploadSong.ts

import {
  collection,
  doc,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";
import { inspectAudio } from "./audio-quality";
import { GOSPEL_GENRES } from "./content-policy";
import { validReleaseDate } from "./song-dates";
import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { db, storage } from "@/lib/firebase";

type UploadSongParams = {
  title: string;
  artist?: string;
  genre?: string;
  country?: string;
  releaseType?: string;
  releaseDate?: string;
  mood?: string;
  monetizationEnabled?: boolean;
  allowDownloads?: boolean;
  payoutAccount?: string;
  rightsOwner?: string;
  rightsConfirmed?: boolean;
  gospelConfirmed?: boolean;
  lyrics?: string;
  licenseNotes?: string;
  masterFile?: File;
  priceMinor?: number;
  audioFile: File;
  coverFile?: File;
  uid: string;
  onProgress?: (percent: number) => void;
};

function safeFileName(name: string) {
  return name.replace(/[^\w.\-]+/g, "_");
}

function normalizeCountry(input?: string) {
  const value = (input || "").toLowerCase().trim();

  if (!value) return "Zambia";

  if (value.includes("zambia")) return "Zambia";
  if (value.includes("nigeria")) return "Nigeria";
  if (value.includes("zimbabwe")) return "Zimbabwe";
  if (value.includes("ghana")) return "Ghana";
  if (value.includes("south africa")) return "South Africa";
  if (value.includes("kenya")) return "Kenya";
  if (value.includes("tanzania")) return "Tanzania";

  return "Zambia";
}

export async function uploadSongToFirebase({
  title,
  artist = "Unknown Artist",
  genre = "Gospel",
  country = "Zambia",
  releaseType = "Single",
  releaseDate = "",
  mood = "",
  monetizationEnabled = true,
  allowDownloads = false,
  payoutAccount = "",
  rightsOwner = "",
  rightsConfirmed = false,
  gospelConfirmed = false,
  lyrics = "",
  licenseNotes = "",
  masterFile,
  priceMinor = 0,
  audioFile,
  coverFile,
  uid,
  onProgress,
}: UploadSongParams) {
  if (!uid) throw new Error("Login required.");
  if (releaseDate && !validReleaseDate(releaseDate)) throw new Error("Enter a valid release date.");
  if (!audioFile) throw new Error("Audio file required.");
  if (
    !title.trim() ||
    !artist.trim() ||
    !rightsOwner.trim() ||
    !rightsConfirmed ||
    !gospelConfirmed ||
    !GOSPEL_GENRES.includes(genre)
  )
    throw new Error(
      "Confirm gospel content and your rights to distribute this release",
    );
  if (!lyrics.trim() && !licenseNotes.trim())
    throw new Error(
      "Provide lyrics or a gospel/instrumental content description for review",
    );
  if (
    masterFile &&
    (!Number.isInteger(priceMinor) || priceMinor < 100 || priceMinor > 1000000)
  )
    throw new Error("Set a master price between ZMW 1 and ZMW 10,000");
  const audioQuality = await inspectAudio(audioFile);
  const masterQuality = masterFile
    ? await inspectAudio(masterFile, true)
    : null;
  if (
    masterQuality &&
    Math.abs(masterQuality.durationSeconds - audioQuality.durationSeconds) > 3
  )
    throw new Error(
      "The premium master must match the streaming release duration",
    );
  if (coverFile) {
    if (
      !coverFile.type.startsWith("image/") ||
      coverFile.size > 10 * 1024 * 1024
    )
      throw new Error("Cover art must be an image under 10 MB");
    const bitmap = await createImageBitmap(coverFile);
    const valid =
      bitmap.width >= 600 &&
      bitmap.height >= 600 &&
      bitmap.width === bitmap.height;
    bitmap.close();
    if (!valid)
      throw new Error(
        "Cover art must be square and at least 600 by 600 pixels",
      );
  }
  const audioHash = Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", await audioFile.arrayBuffer()),
    ),
  )
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  const docRef = doc(collection(db, "songs"));

  const normalizedCountry = normalizeCountry(country);

  const time = Date.now();

  const audioRef = ref(
    storage,
    `songs/${uid}/${time}_${safeFileName(audioFile.name)}`,
  );

  const audioTask = uploadBytesResumable(audioRef, audioFile);

  const audioURL: string = await new Promise((resolve, reject) => {
    audioTask.on(
      "state_changed",
      (snapshot) => {
        const percent = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        onProgress?.(Math.round(percent));
      },
      reject,
      async () => {
        const url = await getDownloadURL(audioTask.snapshot.ref);
        resolve(url);
      },
    );
  });

  let coverURL = "/default-cover.jpg";

  if (coverFile) {
    const coverRef = ref(
      storage,
      `covers/${uid}/${time}_${safeFileName(coverFile.name)}`,
    );

    const coverTask = uploadBytesResumable(coverRef, coverFile);

    coverURL = await new Promise((resolve, reject) => {
      coverTask.on("state_changed", undefined, reject, async () => {
        const url = await getDownloadURL(coverTask.snapshot.ref);
        resolve(url);
      });
    });
  }

  let masterPath = "";
  if (masterFile) {
    masterPath = `masters/${uid}/${docRef.id}/${safeFileName(masterFile.name)}`;
    const task = uploadBytesResumable(ref(storage, masterPath), masterFile);
    await new Promise<void>((resolve, reject) =>
      task.on("state_changed", undefined, reject, () => resolve()),
    );
  }
  const batch = writeBatch(db);
  batch.set(docRef, {
    title: title.trim(),
    artist: artist.trim(),
    genre,
    country: normalizedCountry,
    releaseType,
    ...(releaseDate ? { releaseDate } : {}),
    mood: mood.trim(),
    monetizationEnabled,
    allowDownloads,
    rightsOwner: rightsOwner.trim() || artist.trim(),
    contentCategory: "gospel",
    copyrightStatus: "pending_review",
    qualityStatus: "pending_review",
    audioQuality,
    audioHash,
    premiumEnabled: false,
    premiumRequested: Boolean(masterFile),
    priceMinor: masterFile ? priceMinor : 0,
    currency: "ZMW",
    premiumQualityLabel: masterQuality?.label || "",
    adRevenueEnabled: false,
    audioURL,
    audioUrl: audioURL,
    coverURL,
    coverUrl: coverURL,
    uid,
    streams: 0,
    revenueCents: 0,
    status: "pending_review",
    approved: false,
    createdAt: serverTimestamp(),
    uploadedAt: serverTimestamp(),
  });
  batch.set(doc(db, "releaseAssets", docRef.id), {
    uid,
    songId: docRef.id,
    payoutAccount: payoutAccount.trim(),
    masterPath,
    masterFormat: masterQuality?.container.toLowerCase().includes("flac")
      ? "flac"
      : "wav",
    masterQuality,
    audioHash,
    rightsConfirmed,
    gospelConfirmed,
    lyrics: lyrics.trim(),
    licenseNotes: licenseNotes.trim(),
    reviewStatus: "pending",
    createdAt: serverTimestamp(),
  });
  await batch.commit();

  return { id: docRef.id };
}
