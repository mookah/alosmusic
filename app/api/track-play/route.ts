import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { services } from "@/lib/server-services";
import { playCount, publishable } from "@/lib/content-policy";

const THRESHOLD = 15;
const COOLDOWN = 30 * 60 * 1000;
function signature(value: string) {
  return createHmac(
    "sha256",
    process.env.LISTENER_COOKIE_SECRET ||
      process.env.FIREBASE_ADMIN_PRIVATE_KEY ||
      process.env.FIREBASE_PRIVATE_KEY ||
      "",
  )
    .update(value)
    .digest("hex");
}
function validCookie(cookie: string) {
  const [id, mac] = cookie.split(".");
  if (!id || !mac || !/^[a-f0-9-]{36}$/.test(id) || !/^[a-f0-9]{64}$/.test(mac))
    return false;
  return timingSafeEqual(Buffer.from(mac), Buffer.from(signature(id)));
}
export async function POST(request: NextRequest) {
  try {
    const { db, auth } = services();
    const body = await request.json();
    const songId =
      typeof body.songId === "string" && /^[\w-]{1,160}$/.test(body.songId)
        ? body.songId
        : "";
    if (!songId)
      return NextResponse.json({ error: "Invalid song" }, { status: 400 });
    const songRef = db.collection("songs").doc(songId);
    const song = await songRef.get();
    if (!song.exists || !publishable(song.data()!))
      return NextResponse.json(
        { error: "Release not available" },
        { status: 404 },
      );
    const oldCookie = request.cookies.get("alos_listener")?.value || "";
    const device = validCookie(oldCookie)
      ? oldCookie.split(".")[0]
      : randomUUID();
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
    const user = token ? await auth.verifyIdToken(token) : null;
    const listener = signature(user ? `user:${user.uid}` : `guest:${device}`);
    const historyRef = db
      .collection("listenerHistory")
      .doc(`${listener}_${songId}`);
    if (body.action === "start") {
      const sessionRef = db.collection("listeningSessions").doc();
      await sessionRef.set({
        songId,
        listener,
        startedAt: Timestamp.now(),
        expiresAt: Timestamp.fromMillis(Date.now() + 2 * 60 * 60 * 1000),
        counted: false,
      });
      const response = NextResponse.json({
        sessionId: sessionRef.id,
        thresholdSeconds: THRESHOLD,
      });
      response.cookies.set("alos_listener", `${device}.${signature(device)}`, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 365 * 24 * 3600,
        path: "/",
      });
      return response;
    }
    if (
      !/^[\w-]{1,160}$/.test(body.sessionId || "") ||
      !Number.isFinite(body.listenedSeconds) ||
      body.listenedSeconds < THRESHOLD
    )
      return NextResponse.json(
        { error: "A qualified listening session is required" },
        { status: 400 },
      );
    const sessionRef = db.collection("listeningSessions").doc(body.sessionId);
    const result = await db.runTransaction(async (transaction) => {
      const [session, history, currentSong] = await transaction.getAll(
        sessionRef,
        historyRef,
        songRef,
      );
      const data = session.data();
      if (
        !data ||
        data.listener !== listener ||
        data.songId !== songId ||
        data.expiresAt.toMillis() < Date.now()
      )
        return { counted: false, reason: "invalid-session" };
      if (!currentSong.exists || !publishable(currentSong.data()!))
        return { counted: false, reason: "unavailable" };
      if (
        data.counted ||
        Date.now() - data.startedAt.toMillis() < THRESHOLD * 1000
      )
        return { counted: false, reason: "unqualified" };
      if (
        history.exists &&
        Date.now() - (history.data()?.lastCountedAt?.toMillis() || 0) < COOLDOWN
      )
        return { counted: false, reason: "cooldown" };
      const count = playCount(currentSong.data()!) + 1;
      transaction.update(songRef, {
        plays: count,
        streams: count,
        recentPlays: FieldValue.increment(1),
        ...(!history.exists
          ? { uniqueListeners: FieldValue.increment(1) }
          : {}),
      });
      transaction.set(
        historyRef,
        {
          lastCountedAt: Timestamp.now(),
          songId,
          playCount: FieldValue.increment(1),
        },
        { merge: true },
      );
      transaction.update(sessionRef, { counted: true });
      return { counted: true, plays: count, uniqueListener: !history.exists };
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error(
      "Listening session failed",
      error instanceof Error ? error.message : "Unknown error",
    );
    return NextResponse.json(
      { error: "Listen tracking is temporarily unavailable" },
      { status: 503 },
    );
  }
}
