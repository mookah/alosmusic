import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { requireUser, services } from "@/lib/server-services";
import {
  CURRENCY_META,
  isMethodAllowedForCurrency,
  isSupportedCurrency,
} from "@/lib/african-payments";

export async function GET() {
  return NextResponse.json({
    paymentsReady: Boolean(process.env.FLW_SECRET_KEY && process.env.SITE_URL),
    currencies: CURRENCY_META,
  });
}

export async function POST(request: NextRequest) {
  if (!process.env.FLW_SECRET_KEY || !process.env.SITE_URL) {
    return NextResponse.json(
      {
        error:
          "Live Card & Mobile Money tipping is awaiting Flutterwave merchant credentials.",
      },
      { status: 503 },
    );
  }

  try {
    const user = await requireUser(request);
    if (!user.email) {
      return NextResponse.json(
        { error: "An account email is required to send support." },
        { status: 400 },
      );
    }

    const body = await request.json();
    const artistId =
      typeof body.artistId === "string" && /^[\w-]{1,160}$/.test(body.artistId)
        ? body.artistId
        : "";
    const songId =
      typeof body.songId === "string" && /^[\w-]{1,160}$/.test(body.songId)
        ? body.songId
        : "";
    const artistName =
      typeof body.artistName === "string"
        ? body.artistName.trim().slice(0, 120)
        : "Gospel Artist";
    const donorNote =
      typeof body.donorNote === "string"
        ? body.donorNote.trim().slice(0, 240)
        : "";
    const currency = isSupportedCurrency(body.currency) ? body.currency : null;
    const method = typeof body.method === "string" ? body.method : "";
    const amountMinor = Number(body.amountMinor);

    if (!artistId || !currency || !isMethodAllowedForCurrency(currency, method)) {
      return NextResponse.json(
        { error: "Invalid artist, currency, or payment method." },
        { status: 400 },
      );
    }

    const bounds = CURRENCY_META[currency];
    if (
      !Number.isSafeInteger(amountMinor) ||
      amountMinor < bounds.minTipMinor ||
      amountMinor > bounds.maxTipMinor
    ) {
      return NextResponse.json(
        {
          error: `Please enter an amount between ${(bounds.minTipMinor / 100).toLocaleString()} and ${(bounds.maxTipMinor / 100).toLocaleString()} ${currency}.`,
        },
        { status: 400 },
      );
    }

    const share = Number(process.env.ARTIST_TIP_SHARE_BPS || 8500);
    if (!Number.isInteger(share) || share < 0 || share > 10000) {
      throw new Error("Invalid tip share");
    }

    const { db } = services();
    const reference = `alos_tip_${randomUUID()}`;

    await db
      .collection("orders")
      .doc(reference)
      .set({
        type: "tip",
        uid: user.uid,
        email: user.email,
        artistId,
        artistName,
        songId,
        donorNote,
        amountMinor,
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
        amount: amountMinor / 100,
        currency,
        payment_options: method,
        redirect_url: `${process.env.SITE_URL.replace(/\/$/, "")}/purchase`,
        customer: { email: user.email, name: user.name || user.email },
        customizations: {
          title: "ALOSMUSIC — Bless Artist",
          description: `Support ${artistName} on ALOSMusic`,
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
    ) {
      throw new Error("Could not open payment checkout");
    }

    return NextResponse.json({ url: payload.data.link, orderId: reference });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error && error.message.includes("Sign in")
            ? "Sign in to send support to an artist"
            : "Tip checkout is temporarily unavailable",
      },
      { status: 503 },
    );
  }
}
