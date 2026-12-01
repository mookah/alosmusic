import { NextRequest, NextResponse } from "next/server";
import { getStorage } from "firebase-admin/storage";
import { FieldValue } from "firebase-admin/firestore";
import { services, requireUser } from "@/lib/server-services";
import { publishable } from "@/lib/content-policy";

function safeDownloadName(
  title: unknown,
  artist: unknown,
  fallbackId: string,
  ext: string,
) {
  const cleanTitle = String(title || "").trim();
  const cleanArtist = String(artist || "").trim();
  const base =
    cleanArtist && cleanTitle
      ? `${cleanArtist} - ${cleanTitle} (ALOSMusic)`
      : cleanTitle || fallbackId;
  const ascii = base
    .replace(/[\\/:*?"<>|\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return `${ascii || fallbackId}.${ext}`;
}

function extractStorageObject(rawUrl: string): {
  bucket: string;
  objectPath: string;
} | null {
  try {
    const parsed = new URL(rawUrl);
    const configuredBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "";
    const projectId =
      process.env.FIREBASE_ADMIN_PROJECT_ID ||
      process.env.FIREBASE_PROJECT_ID ||
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
      "";
    const allowedBuckets = new Set(
      [
        configuredBucket,
        projectId ? `${projectId}.firebasestorage.app` : "",
        projectId ? `${projectId}.appspot.com` : "",
      ].filter(Boolean),
    );

    if (
      parsed.hostname === "firebasestorage.googleapis.com" &&
      parsed.pathname.startsWith("/v0/b/")
    ) {
      const match = parsed.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
      if (!match) return null;
      const bucket = decodeURIComponent(match[1]);
      const objectPath = decodeURIComponent(match[2]);
      if (allowedBuckets.size > 0 && !allowedBuckets.has(bucket)) return null;
      return { bucket, objectPath };
    }

    if (parsed.hostname === "storage.googleapis.com") {
      const parts = parsed.pathname.replace(/^\/+/, "").split("/");
      if (parts.length < 2) return null;
      const bucket = decodeURIComponent(parts[0]);
      const objectPath = decodeURIComponent(parts.slice(1).join("/"));
      if (allowedBuckets.size > 0 && !allowedBuckets.has(bucket)) return null;
      return { bucket, objectPath };
    }
  } catch {
    return null;
  }
  return null;
}

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("song") || "";
  const wantsJson = request.nextUrl.searchParams.get("mode") === "url";
  if (!/^[\w-]{1,160}$/.test(id))
    return NextResponse.json({ error: "Invalid song" }, { status: 400 });

  try {
    const { db } = services();
    const songRef = db.collection("songs").doc(id);
    const snapshot = await songRef.get();
    const song = snapshot.data();
    if (!song || !publishable(song))
      return NextResponse.json(
        { error: "Release unavailable" },
        { status: 404 },
      );

    if (request.nextUrl.searchParams.get("quality") === "master") {
      const user = await requireUser(request);
      const purchase = await db
        .collection("users")
        .doc(user.uid)
        .collection("purchases")
        .doc(id)
        .get();
      if (!purchase.exists)
        return NextResponse.json(
          { error: "Purchase this edition to download it" },
          { status: 403 },
        );
      const assets = (
        await db.collection("releaseAssets").doc(id).get()
      ).data();
      if (!assets?.masterPath?.startsWith(`masters/${song.uid}/`))
        throw new Error("Master unavailable");
      const ext = assets.masterFormat === "flac" ? "flac" : "wav";
      const filename = safeDownloadName(song.title, song.artist, id, ext);
      const [url] = await getStorage()
        .bucket(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET)
        .file(assets.masterPath)
        .getSignedUrl({
          action: "read",
          expires: Date.now() + 5 * 60 * 1000,
          responseDisposition: `attachment; filename="${filename}"`,
        });
      return NextResponse.json({ url, filename });
    }

    if (song.allowDownloads === false)
      return NextResponse.json(
        { error: "Free downloads are not enabled by this artist" },
        { status: 403 },
      );

    const rawUrl = String(song.audioURL || song.audioUrl || "");
    if (!rawUrl)
      return NextResponse.json(
        { error: "Audio file is not available for this release" },
        { status: 404 },
      );

    const filename = safeDownloadName(song.title, song.artist, id, "mp3");
    const storageObj = extractStorageObject(rawUrl);

    if (!storageObj) {
      return NextResponse.json(
        { error: "Unsupported download source" },
        { status: 400 },
      );
    }

    // Increment download counter non-blockingly so download starts immediately.
    void songRef
      .update({ downloads: FieldValue.increment(1) })
      .catch(() => {});

    // Generate a direct 5-minute signed attachment URL from GCS/Firebase Storage
    // so downloads start instantly, show browser progress, and never hit
    // Vercel's 4.5 MB serverless response body limit.
    try {
      const [signedUrl] = await getStorage()
        .bucket(storageObj.bucket)
        .file(storageObj.objectPath)
        .getSignedUrl({
          action: "read",
          expires: Date.now() + 5 * 60 * 1000,
          responseDisposition: `attachment; filename="${filename}"`,
          responseType: "audio/mpeg",
        });

      if (wantsJson) {
        return NextResponse.json({ url: signedUrl, filename });
      }
      return NextResponse.redirect(signedUrl, 302);
    } catch {
      // Fallback: stream via server if signing fails in a restricted environment.
      if (wantsJson) {
        return NextResponse.json({
          url: `/api/download?song=${encodeURIComponent(id)}`,
          filename,
        });
      }
      const upstream = await fetch(rawUrl, {
        signal: AbortSignal.timeout(45000),
      });
      if (!upstream.ok || !upstream.body) throw new Error("Audio unavailable");
      const headers = new Headers({
        "Content-Type": upstream.headers.get("content-type") || "audio/mpeg",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      });
      const contentLength = upstream.headers.get("content-length");
      if (contentLength) headers.set("Content-Length", contentLength);
      return new NextResponse(upstream.body, { headers });
    }
  } catch (error) {
    console.error(
      "Download failed:",
      error instanceof Error ? error.message : "Unknown error",
    );
    return NextResponse.json(
      { error: "Download temporarily unavailable" },
      { status: 503 },
    );
  }
}
