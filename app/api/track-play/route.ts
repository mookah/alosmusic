import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { services } from "@/lib/server-services";
import { playCount, publishable } from "@/lib/content-policy";

const THRESHOLD_STANDARD = 30;
const THRESHOLD_SHORT = 15;
const COOLDOWN = 30 * 60 * 1000;
const IP_WINDOW_MS = 60 * 60 * 1000;
const MAX_PLAYS_PER_IP_SONG_HOUR = 4;

// Lightweight in-memory sliding window per serverless instance to deter rapid
// cookie-clearing bot loops without adding extra Firestore reads on every play.
const ipSongHits = new Map<string, number[]>();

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

function getClientIp(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return (
    request.headers.get("x-real-ip") ||
    request.headers.get("cf-connecting-ip") ||
    ""
  ).trim();
}

function checkIpVelocity(ipHash: string, songId: string) {
  if (!ipHash) return true;
  const key = `${ipHash}_${songId}`;
  const now = Date.now();
  const recent = (ipSongHits.get(key) || []).filter(
    (t) => now - t < IP_WINDOW_MS,
  );
  if (recent.length >= MAX_PLAYS_PER_IP_SONG_HOUR) {
    ipSongHits.set(key, recent);
    return false;
  }
  recent.push(now);
  ipSongHits.set(key, recent);
  if (ipSongHits.size > 5000) {
    // Periodic pruning so memory stays bounded.
    for (const [k, list] of ipSongHits.entries()) {
      if (!list.some((t) => now - t < IP_WINDOW_MS)) ipSongHits.delete(k);
    }
  }
  return true;
}

function formatDayKey(d: Date) {
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getISOWeekKey(d: Date) {
  const date = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((+date - +yearStart) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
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

    const durationSeconds = Number(
      song.data()?.audioQuality?.durationSeconds || 0,
    );
    const threshold =
      durationSeconds > 0 && durationSeconds < 45
        ? THRESHOLD_SHORT
        : THRESHOLD_STANDARD;

    const oldCookie = request.cookies.get("alos_listener")?.value || "";
    const device = validCookie(oldCookie)
      ? oldCookie.split(".")[0]
      : randomUUID();
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
    const user = token ? await auth.verifyIdToken(token) : null;
    const listener = signature(user ? `user:${user.uid}` : `guest:${device}`);
    const rawIp = getClientIp(request);
    const ipHash = rawIp ? signature(`ip:${rawIp}`) : "";
    const listenerCountry = (
      request.headers.get("x-vercel-ip-country") ||
      request.headers.get("cf-ipcountry") ||
      "ZM"
    )
      .toUpperCase()
      .slice(0, 4);

    const historyRef = db
      .collection("listenerHistory")
      .doc(`${listener}_${songId}`);

    if (body.action === "start") {
      const sessionRef = db.collection("listeningSessions").doc();
      await sessionRef.set({
        songId,
        listener,
        thresholdSeconds: threshold,
        startedAt: Timestamp.now(),
        expiresAt: Timestamp.fromMillis(Date.now() + 2 * 60 * 60 * 1000),
        counted: false,
      });
      const response = NextResponse.json({
        sessionId: sessionRef.id,
        thresholdSeconds: threshold,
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
      body.listenedSeconds < threshold
    )
      return NextResponse.json(
        { error: "A qualified listening session is required" },
        { status: 400 },
      );

    if (!checkIpVelocity(ipHash, songId)) {
      return NextResponse.json({ counted: false, reason: "rate-limited" });
    }

    const sessionRef = db.collection("listeningSessions").doc(body.sessionId);
    const result = await db.runTransaction(async (transaction) => {
      const [session, history, currentSong] = await transaction.getAll(
        sessionRef,
        historyRef,
        songRef,
      );
      const data = session.data();
      const sessionThreshold = Number(data?.thresholdSeconds || threshold);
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
        Date.now() - data.startedAt.toMillis() < sessionThreshold * 1000
      )
        return { counted: false, reason: "unqualified" };
      if (
        history.exists &&
        Date.now() - (history.data()?.lastCountedAt?.toMillis() || 0) < COOLDOWN
      )
        return { counted: false, reason: "cooldown" };

      const count = playCount(currentSong.data()!) + 1;
      const nowDate = new Date();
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
      transaction.set(db.collection("play_events").doc(sessionRef.id), {
        songId,
        artistId: currentSong.data()?.uid || "",
        country: listenerCountry,
        dayKey: formatDayKey(nowDate),
        weekKey: getISOWeekKey(nowDate),
        monthKey: formatDayKey(nowDate).slice(0, 7),
        listener,
        createdAt: Timestamp.now(),
      });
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
