import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { services } from "@/lib/server-services";
import { publishable } from "@/lib/content-policy";
export async function POST(request: NextRequest) {
  const secret = process.env.AD_SETTLEMENT_SECRET;
  if (!secret)
    return NextResponse.json(
      { error: "Ad settlement is not configured" },
      { status: 503 },
    );
  const raw = await request.text();
  const signature = request.headers.get("x-alos-signature") || "";
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  if (
    !/^[a-f0-9]{64}$/.test(signature) ||
    !timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
  )
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  try {
    const {
      eventId,
      campaignId,
      songId,
      amountMinor,
      currency,
      settlementReference,
    } = JSON.parse(raw);
    if (
      ![eventId, campaignId, songId].every(
        (value) => typeof value === "string" && /^[\w-]{1,160}$/.test(value),
      ) ||
      !Number.isSafeInteger(amountMinor) ||
      amountMinor <= 0 ||
      currency !== "ZMW" ||
      typeof settlementReference !== "string" ||
      settlementReference.length < 4 ||
      settlementReference.length > 200
    )
      return NextResponse.json(
        { error: "Invalid settlement" },
        { status: 400 },
      );
    const { db } = services();
    await db.runTransaction(async (tx) => {
      const ledgerRef = db.collection("artistLedger").doc(`ad_${eventId}`);
      const campaignRef = db.collection("adCampaigns").doc(campaignId);
      const songRef = db.collection("songs").doc(songId);
      const ledger = await tx.get(ledgerRef);
      if (ledger.exists) {
        const entry = ledger.data()!;
        if (
          entry.campaignId !== campaignId ||
          entry.songId !== songId ||
          entry.grossMinor !== amountMinor ||
          entry.currency !== currency ||
          entry.settlementReference !== settlementReference
        )
          throw new Error("Settlement replay mismatch");
        return;
      }
      const campaign = (await tx.get(campaignRef)).data(),
        song = (await tx.get(songRef)).data();
      if (
        !campaign?.fundingVerified ||
        !campaign.approved ||
        campaign.currency !== currency ||
        campaign.remainingBudgetMinor < amountMinor ||
        !song ||
        !publishable(song) ||
        !song.adRevenueEnabled
      )
        throw new Error("Settlement is not eligible");
      const share = Number(process.env.ARTIST_SHARE_BPS || 8000);
      if (!Number.isInteger(share) || share < 0 || share > 10000)
        throw new Error("Invalid revenue share configuration");
      const earned = Math.round((amountMinor * share) / 10000);
      tx.update(campaignRef, {
        remainingBudgetMinor: FieldValue.increment(-amountMinor),
      });
      tx.set(ledgerRef, {
        artistId: song.uid,
        songId,
        campaignId,
        type: "ad",
        currency,
        grossMinor: amountMinor,
        artistRevenueMinor: earned,
        settlementReference,
        createdAt: Timestamp.now(),
      });
      tx.update(songRef, {
        revenueMinor: FieldValue.increment(earned),
        revenueCurrency: currency,
      });
    });
    return NextResponse.json({ recorded: true });
  } catch {
    return NextResponse.json(
      { error: "Settlement could not be recorded" },
      { status: 400 },
    );
  }
}
