import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { requireUser, services } from "@/lib/server-services";
import { isSupportedCurrency } from "@/lib/african-payments";

const PAYOUT_CHANNELS = [
  "MTN Mobile Money",
  "Airtel Money",
  "Zamtel Kwacha",
  "M-Pesa",
  "Telecel / Vodafone Cash",
  "Bank Transfer",
] as const;

type CurrencyMap = Record<string, number>;

async function computeBalances(
  db: FirebaseFirestore.Firestore,
  artistId: string,
) {
  const [ledgerSnap, requestsSnap] = await Promise.all([
    db.collection("artistLedger").where("artistId", "==", artistId).get(),
    db.collection("payoutRequests").where("artistId", "==", artistId).get(),
  ]);

  const earned: CurrencyMap = {};
  const pending: CurrencyMap = {};
  const paid: CurrencyMap = {};
  const available: CurrencyMap = {};

  for (const doc of ledgerSnap.docs) {
    const entry = doc.data();
    const cur = String(entry.currency || "ZMW").toUpperCase();
    earned[cur] = (earned[cur] || 0) + Number(entry.artistRevenueMinor || 0);
  }

  const requests = requestsSnap.docs
    .map((doc) => {
      const data = doc.data();
      const cur = String(data.currency || "ZMW").toUpperCase();
      const amount = Number(data.amountMinor || 0);
      if (data.status === "pending" || data.status === "processing") {
        pending[cur] = (pending[cur] || 0) + amount;
      } else if (data.status === "paid") {
        paid[cur] = (paid[cur] || 0) + amount;
      }
      return {
        id: doc.id,
        currency: cur,
        amountMinor: amount,
        status: String(data.status || "pending"),
        channel: String(data.channel || ""),
        accountNumber: String(data.accountNumber || ""),
        accountName: String(data.accountName || ""),
        transferReference: String(data.transferReference || ""),
        note: String(data.note || ""),
        createdAtSeconds: data.createdAt?.seconds || 0,
      };
    })
    .sort((a, b) => b.createdAtSeconds - a.createdAtSeconds);

  const currencies = new Set([
    ...Object.keys(earned),
    ...Object.keys(pending),
    ...Object.keys(paid),
  ]);
  for (const cur of currencies) {
    available[cur] = Math.max(
      0,
      (earned[cur] || 0) - (pending[cur] || 0) - (paid[cur] || 0),
    );
  }

  return { earned, pending, paid, available, requests };
}

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const { db } = services();
    const [profileSnap, balances] = await Promise.all([
      db.collection("payoutProfiles").doc(user.uid).get(),
      computeBalances(db, user.uid),
    ]);

    return NextResponse.json({
      profile: profileSnap.exists ? profileSnap.data() : null,
      channels: PAYOUT_CHANNELS,
      ...balances,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sign in required" },
      { status: 401 },
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const body = await request.json();
    const channel = String(body.channel || "").trim();
    const accountName = String(body.accountName || "").trim().slice(0, 120);
    const accountNumber = String(body.accountNumber || "").trim().slice(0, 60);
    const country = String(body.country || "Zambia").trim().slice(0, 60);
    const bankName = String(body.bankName || "").trim().slice(0, 100);

    if (
      !(PAYOUT_CHANNELS as readonly string[]).includes(channel) ||
      accountName.length < 2 ||
      accountNumber.length < 6
    ) {
      return NextResponse.json(
        {
          error:
            "Provide a valid payout channel, full account name, and Mobile Money number or bank account.",
        },
        { status: 400 },
      );
    }

    const { db } = services();
    const profile = {
      uid: user.uid,
      channel,
      accountName,
      accountNumber,
      country,
      bankName,
      updatedAt: Timestamp.now(),
    };
    await db
      .collection("payoutProfiles")
      .doc(user.uid)
      .set(profile, { merge: true });

    return NextResponse.json({ saved: true, profile });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Could not save payout account",
      },
      { status: 400 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const body = await request.json();
    const currency = isSupportedCurrency(body.currency) ? body.currency : null;
    const amountMinor = Number(body.amountMinor);

    if (!currency || !Number.isSafeInteger(amountMinor) || amountMinor < 100) {
      return NextResponse.json(
        { error: "Enter a valid withdrawal amount (minimum 1.00)." },
        { status: 400 },
      );
    }

    const { db } = services();
    const profileSnap = await db.collection("payoutProfiles").doc(user.uid).get();
    const profile = profileSnap.data();
    if (!profile?.channel || !profile?.accountNumber || !profile?.accountName) {
      return NextResponse.json(
        { error: "Save your Mobile Money or Bank payout account first." },
        { status: 400 },
      );
    }

    const balances = await computeBalances(db, user.uid);
    const avail = balances.available[currency] || 0;
    if (amountMinor > avail) {
      return NextResponse.json(
        { error: "Requested amount exceeds your available balance." },
        { status: 409 },
      );
    }

    const reqRef = db.collection("payoutRequests").doc();
    await reqRef.set({
      artistId: user.uid,
      artistEmail: user.email || "",
      artistName: user.name || profile.accountName,
      currency,
      amountMinor,
      channel: profile.channel,
      accountName: profile.accountName,
      accountNumber: profile.accountNumber,
      country: profile.country || "Zambia",
      bankName: profile.bankName || "",
      status: "pending",
      createdAt: Timestamp.now(),
    });

    return NextResponse.json({
      requested: true,
      requestId: reqRef.id,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not submit payout request",
      },
      { status: 400 },
    );
  }
}
