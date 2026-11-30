import { NextRequest, NextResponse } from "next/server";
import { services } from "@/lib/server-services";
import { publishable } from "@/lib/content-policy";

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("song") || "";
  if (!/^[\w-]{1,160}$/.test(id)) {
    return NextResponse.json({ error: "Invalid song" }, { status: 400 });
  }
  try {
    const { db } = services();
    const song = (await db.collection("songs").doc(id).get()).data();
    if (!song || !publishable(song)) {
      return NextResponse.json({ error: "Release unavailable" }, { status: 404 });
    }
    const source = new URL(song.audioURL || song.audioUrl || "");
    const bucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
    if (!bucket || source.protocol !== "https:" || source.port ||
        source.hostname !== "firebasestorage.googleapis.com" ||
        !source.pathname.startsWith(`/v0/b/${bucket}/o/`)) {
      throw new Error("Unsupported audio source");
    }
    const upstream = await fetch(source, {
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    });
    if (!upstream.ok || !upstream.body ||
        Number(upstream.headers.get("content-length")) > 40_000_000) {
      throw new Error("Audio unavailable");
    }
    return new NextResponse(upstream.body, {
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "audio/mpeg",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Spectrum audio unavailable" }, { status: 503 });
  }
}
