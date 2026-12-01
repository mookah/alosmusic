import { NextRequest, NextResponse } from "next/server";
import { getStorage } from "firebase-admin/storage";
import { Timestamp } from "firebase-admin/firestore";
import { requireModerator, services } from "@/lib/server-services";
import { runCopyrightScan, type CatalogSongForScan } from "@/lib/copyright-engine";

export async function POST(request: NextRequest) {
  try {
    const moderator = await requireModerator(request);
    const { songId } = await request.json();
    if (!/^[\w-]{1,160}$/.test(songId || "")) {
      return NextResponse.json({ error: "Invalid songId" }, { status: 400 });
    }

    const { db } = services();
    const songRef = db.collection("songs").doc(songId);
    const snap = await songRef.get();
    const song = snap.data();
    if (!song) {
      return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }

    const rawUrl = String(song.audioURL || song.audioUrl || "");
    const source = new URL(rawUrl);
    const bucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
    if (
      !bucket ||
      source.hostname !== "firebasestorage.googleapis.com" ||
      !source.pathname.startsWith("/v0/b/")
    ) {
      return NextResponse.json(
        { error: "Unsupported audio source for copyright scan" },
        { status: 400 },
      );
    }

    const match = source.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
    if (!match) {
      return NextResponse.json(
        { error: "Could not locate audio file path" },
        { status: 400 },
      );
    }

    const sourceBucket = decodeURIComponent(match[1]);
    const objectPath = decodeURIComponent(match[2]);
    const file = getStorage().bucket(sourceBucket).file(objectPath);
    const [meta] = await file.getMetadata();
    if (Number(meta.size) > 100 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Audio exceeds 100 MB scan limit" },
        { status: 400 },
      );
    }

    const [bytes] = await file.download();
    const catalogSnap = await db.collection("songs").limit(500).get();
    const existingSongs: CatalogSongForScan[] = catalogSnap.docs
      .filter((d) => d.id !== songId && d.data().approved === true)
      .map((d) => ({
        id: d.id,
        title: d.data().title,
        artist: d.data().artist,
        approved: d.data().approved,
        audioHash: d.data().audioHash,
        acousticSignature: d.data().acousticSignature,
        audioQuality: d.data().audioQuality,
      }));

    const scan = await runCopyrightScan({
      songId,
      title: String(song.title || ""),
      artist: String(song.artist || ""),
      durationSeconds: song.audioQuality?.durationSeconds,
      bytes,
      audioHash: typeof song.audioHash === "string" ? song.audioHash : undefined,
      existingSongs,
    });

    await Promise.all([
      songRef.update({
        audioHash: scan.audioHash,
        acousticSignature: scan.acousticSignature,
        copyrightScanVerdict: scan.verdict,
        copyrightScanSummary: scan.summary,
        copyrightScannedAt: Timestamp.now(),
      }),
      db
        .collection("releaseAssets")
        .doc(songId)
        .set(
          {
            copyrightScan: {
              ...scan,
              scannedBy: moderator.uid,
            },
          },
          { merge: true },
        ),
    ]);

    return NextResponse.json({ scan });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Copyright scan failed",
      },
      { status: 403 },
    );
  }
}
