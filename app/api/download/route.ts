import { NextRequest, NextResponse } from "next/server";
import { getStorage } from "firebase-admin/storage";
import { FieldValue } from "firebase-admin/firestore";
import { services, requireUser } from "@/lib/server-services";
import { publishable } from "@/lib/content-policy";
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("song") || "";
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
    let url: string;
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
      [url] = await getStorage()
        .bucket(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET)
        .file(assets.masterPath)
        .getSignedUrl({
          action: "read",
          expires: Date.now() + 5 * 60 * 1000,
          responseDisposition: `attachment; filename="${id}.${assets.masterFormat === "flac" ? "flac" : "wav"}"`,
        });
      return NextResponse.json({ url });
    }
    if (song.allowDownloads === false)
      return NextResponse.json(
        { error: "The artist has not enabled free downloads" },
        { status: 403 },
      );
    url = song.audioURL || song.audioUrl;
    const source = new URL(url);
    const bucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
    if (
      !bucket ||
      source.hostname !== "firebasestorage.googleapis.com" ||
      !source.pathname.startsWith(`/v0/b/${bucket}/o/`)
    )
      throw new Error("Unsupported download source");
    const upstream = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!upstream.ok || !upstream.body) throw new Error("Audio unavailable");
    await songRef.update({ downloads: FieldValue.increment(1) });
    return new NextResponse(upstream.body, {
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "audio/mpeg",
        "Content-Disposition": `attachment; filename="${id}.mp3"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Download temporarily unavailable" },
      { status: 503 },
    );
  }
}
