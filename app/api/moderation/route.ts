import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { createHash } from "node:crypto";
import { inspectAudio } from "@/lib/audio-quality";
import { computeAcousticSignature } from "@/lib/copyright-engine";
import { requireModerator, services } from "@/lib/server-services";

export async function GET(request: NextRequest) {
  try {
    await requireModerator(request);
    const { db } = services();
    const snapshot = await db
      .collection("songs")
      .where("approved", "==", false)
      .limit(100)
      .get();
    const reports = await db
      .collection("contentReports")
      .where("status", "==", "open")
      .limit(100)
      .get();
    const byId = new Map(snapshot.docs.map((doc) => [doc.id, doc]));
    for (const report of reports.docs) {
      const id = report.data().songId;
      if (id && !byId.has(id)) {
        const release = await db.collection("songs").doc(id).get();
        if (release.exists)
          byId.set(id, release as (typeof snapshot.docs)[number]);
      }
    }
    const songs = await Promise.all(
      [...byId.values()].map(async (doc) => ({
        ...doc.data(),
        id: doc.id,
        reports: reports.docs
          .filter((report) => report.data().songId === doc.id)
          .map((report) => ({
            reason: report.data().reason,
            description: report.data().description,
          })),
        review:
          (await db.collection("releaseAssets").doc(doc.id).get()).data() || {},
      })),
    );
    return NextResponse.json({ songs });
  } catch {
    return NextResponse.json(
      { error: "Moderator access required" },
      { status: 403 },
    );
  }
}
export async function POST(request: NextRequest) {
  try {
    const moderator = await requireModerator(request);
    const {
      songId,
      decision,
      gospelReviewed,
      rightsReviewed,
      qualityReviewed,
      note,
    } = await request.json();
    if (
      !/^[\w-]{1,160}$/.test(songId || "") ||
      !["approve", "reject", "hold"].includes(decision)
    )
      return NextResponse.json({ error: "Invalid review" }, { status: 400 });
    const { db } = services();
    const ref = db.collection("songs").doc(songId);
    const snapshot = await ref.get();
    const song = snapshot.data();
    if (!song)
      return NextResponse.json({ error: "Release not found" }, { status: 404 });
    const assetsRef = db.collection("releaseAssets").doc(songId);
    const assets = (await assetsRef.get()).data();
    let audioQuality, masterQuality, audioHash, acousticSignature;
    if (decision === "approve") {
      if (
        !gospelReviewed ||
        !rightsReviewed ||
        !qualityReviewed ||
        !assets?.rightsConfirmed ||
        !assets.gospelConfirmed ||
        (!assets.lyrics && !assets.licenseNotes) ||
        song.contentCategory !== "gospel"
      )
        return NextResponse.json(
          {
            error:
              "Gospel, rights and quality checks are required before approval",
          },
          { status: 400 },
        );
      const source = new URL(song.audioURL || "");
      const bucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
      if (
        !bucket ||
        source.hostname !== "firebasestorage.googleapis.com" ||
        !source.pathname.startsWith(`/v0/b/${bucket}/o/`)
      )
        throw new Error("Untrusted audio source");
      const path = decodeURIComponent(source.pathname.split("/o/")[1] || "");
      if (!path.startsWith(`songs/${song.uid}/`))
        throw new Error("Audio ownership mismatch");
      const file = getStorage().bucket(bucket).file(path);
      const [metadata] = await file.getMetadata();
      if (Number(metadata.size) > 100 * 1024 * 1024)
        throw new Error("Streaming file exceeds size limit");
      const [bytes] = await file.download();
      audioQuality = await inspectAudio(
        new File([new Uint8Array(bytes)], "stream.mp3", { type: "audio/mpeg" }),
      );
      audioHash = createHash("sha256").update(bytes).digest("hex");
      acousticSignature = computeAcousticSignature(bytes);
      const duplicates = await db
        .collection("songs")
        .where("audioHash", "==", audioHash)
        .get();
      if (
        duplicates.docs.some(
          (doc) => doc.id !== songId && doc.data().approved === true,
        )
      )
        throw new Error(
          "An approved release has an identical recording; resolve the ownership conflict first",
        );
      if (song.premiumRequested) {
        if (!assets.masterPath?.startsWith(`masters/${song.uid}/`))
          throw new Error("Master ownership mismatch");
        const master = getStorage().bucket(bucket).file(assets.masterPath);
        const [meta] = await master.getMetadata();
        if (Number(meta.size) > 200 * 1024 * 1024)
          throw new Error("Master exceeds size limit");
        const [data] = await master.download();
        masterQuality = await inspectAudio(
          new File(
            [new Uint8Array(data)],
            assets.masterFormat === "flac" ? "master.flac" : "master.wav",
          ),
          true,
        );
        if (
          Math.abs(
            masterQuality.durationSeconds - audioQuality.durationSeconds,
          ) > 3
        )
          throw new Error("Master and stream do not match");
        await master.setMetadata({
          metadata: { firebaseStorageDownloadTokens: null },
        });
      }
    }
    const batch = db.batch();
    batch.update(ref, {
      ...(decision === "approve" && !song.publishedAt ? { publishedAt: Timestamp.now() } : {}),
      approved: decision === "approve",
      status:
        decision === "approve"
          ? "live"
          : decision === "reject"
            ? "rejected"
            : "pending_review",
      qualityStatus: decision === "approve" ? "approved" : "pending_review",
      copyrightStatus: decision === "approve" ? "cleared" : "pending_review",
      contentCategory: "gospel",
      premiumEnabled: decision === "approve" && Boolean(masterQuality),
      adRevenueEnabled:
        decision === "approve" && song.monetizationEnabled === true,
      reviewedAt: Timestamp.now(),
      reviewNote: typeof note === "string" ? note.slice(0, 2000) : "",
      ...(audioQuality ? { audioQuality, audioHash, acousticSignature } : {}),
      ...(masterQuality ? { premiumQualityLabel: masterQuality.label } : {}),
    });
    batch.set(
      assetsRef,
      {
        reviewStatus: decision,
        reviewer: moderator.uid,
        reviewedAt: Timestamp.now(),
      },
      { merge: true },
    );
    batch.set(db.collection("moderationAudit").doc(), {
      songId,
      reviewer: moderator.uid,
      decision,
      gospelReviewed: Boolean(gospelReviewed),
      rightsReviewed: Boolean(rightsReviewed),
      qualityReviewed: Boolean(qualityReviewed),
      createdAt: Timestamp.now(),
    });
    const reports = await db
      .collection("contentReports")
      .where("songId", "==", songId)
      .get();
    for (const report of reports.docs)
      if (report.data().status === "open")
        batch.update(report.ref, {
          status: "resolved",
          decision,
          reviewedAt: Timestamp.now(),
        });
    await batch.commit();
    return NextResponse.json({ reviewed: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Review failed" },
      { status: 403 },
    );
  }
}
