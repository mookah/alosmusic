import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { services, requireUser } from "@/lib/server-services";
import { publishable } from "@/lib/content-policy";
import {
  CURRENCY_META,
  isMethodAllowedForCurrency,
  isSupportedCurrency,
} from "@/lib/african-payments";

export async function GET(request: NextRequest) {
  const songId = request.nextUrl.searchParams.get("song") || "";
  if (!/^[\w-]{1,160}$/.test(songId))
    return NextResponse.json({ error: "Invalid release" }, { status: 400 });
  try {
    const { db } = services();
    const song = await db.collection("songs").doc(songId).get();
    if (!song.exists || !publishable(song.data()!))
      return NextResponse.json(
        { error: "Release unavailable" },
        { status: 404 },
      );
    const data = song.data()!;
    const currency = isSupportedCurrency(data.currency) ? data.currency : "ZMW";
    return NextResponse.json({
      available:
        data.premiumEnabled === true &&
        data.qualityStatus === "approved" &&
        data.priceMinor > 0,
      paymentsReady: Boolean(
        process.env.FLW_SECRET_KEY && process.env.SITE_URL,
      ),
      amountMinor: data.priceMinor || 0,
      currency,
      methods: CURRENCY_META[currency].methods,
      quality: data.premiumQualityLabel || "Lossless master",
    });
  } catch {
    return NextResponse.json(
      { error: "Purchases are temporarily unavailable" },
      { status: 503 },
    );
  }
}

export async function POST(request: NextRequest) {
  if (!process.env.FLW_SECRET_KEY || !process.env.SITE_URL)
    return NextResponse.json(
      { error: "Purchases are not open yet. Please check back soon." },
      { status: 503 },
    );
  try {
    const user = await requireUser(request);
    if (!user.email)
      return NextResponse.json(
        { error: "An account email is required" },
        { status: 400 },
      );
    const { songId, method } = await request.json();
    if (!/^[\w-]{1,160}$/.test(songId || "") || typeof method !== "string")
      return NextResponse.json({ error: "Invalid purchase" }, { status: 400 });
    const { db } = services();
    const [songSnap, assetsSnap, existing] = await Promise.all([
      db.collection("songs").doc(songId).get(),
      db.collection("releaseAssets").doc(songId).get(),
      db
        .collection("users")
        .doc(user.uid)
        .collection("purchases")
        .doc(songId)
        .get(),
    ]);
    if (existing.exists) return NextResponse.json({ owned: true });
    const song = songSnap.data(),
      assets = assetsSnap.data();
    const currency = isSupportedCurrency(song?.currency) ? song.currency : null;
    if (
      !song ||
      !currency ||
      !isMethodAllowedForCurrency(currency, method) ||
      !publishable(song) ||
      song.premiumEnabled !== true ||
      song.qualityStatus !== "approved" ||
      !assets?.masterPath?.startsWith(`masters/${song.uid}/`) ||
      !Number.isInteger(song.priceMinor) ||
      song.priceMinor <= 0 ||
      song.priceMinor > 10000000
    )
      return NextResponse.json(
        {
          error:
            "A verified high-quality edition is not available for this release yet.",
        },
        { status: 409 },
      );
    const share = Number(process.env.ARTIST_SHARE_BPS || 8000);
    if (!Number.isInteger(share) || share < 0 || share > 10000)
      throw new Error("Invalid revenue share");
    const reference = `alos_${randomUUID()}`;
    await db
      .collection("orders")
      .doc(reference)
      .set({
        type: "sale",
        uid: user.uid,
        email: user.email,
        songId,
        artistId: song.uid,
        amountMinor: song.priceMinor,
        currency,
        artistShareBps: share,
        status: "pending",
        createdAt: Timestamp.now(),
      });
    const response = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tx_ref: reference,
        amount: song.priceMinor / 100,
        currency,
        payment_options: method,
        redirect_url: `${process.env.SITE_URL.replace(/\/$/, "")}/purchase`,
        customer: { email: user.email, name: user.name || user.email },
        customizations: {
          title: "ALOSMUSIC",
          description: `${song.title} - ${song.premiumQualityLabel || "Lossless master"}`,
        },
      }),
      signal: AbortSignal.timeout(15000),
    });
    const payload = await response.json();
    if (
      !response.ok ||
      payload.status !== "success" ||
      !payload.data?.link ||
      new URL(payload.data.link).protocol !== "https:" ||
      !new URL(payload.data.link).hostname.endsWith(".flutterwave.com")
    )
      throw new Error("Checkout could not be created");
    return NextResponse.json({ url: payload.data.link, orderId: reference });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error && error.message.includes("Sign in")
            ? "Sign in to purchase music"
            : "Checkout is temporarily unavailable",
      },
      { status: 503 },
    );
  }
}
