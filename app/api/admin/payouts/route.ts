import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { requireModerator, services } from "@/lib/server-services";

export async function GET(request: NextRequest) {
  try {
    await requireModerator(request);
    const { db } = services();
    const snap = await db
      .collection("payoutRequests")
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();

    const requests = snap.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        artistId: String(data.artistId || ""),
        artistName: String(data.artistName || "Artist"),
        artistEmail: String(data.artistEmail || ""),
        currency: String(data.currency || "ZMW"),
        amountMinor: Number(data.amountMinor || 0),
        channel: String(data.channel || ""),
        accountName: String(data.accountName || ""),
        accountNumber: String(data.accountNumber || ""),
        country: String(data.country || ""),
        status: String(data.status || "pending"),
        transferReference: String(data.transferReference || ""),
        note: String(data.note || ""),
        createdAtSeconds: data.createdAt?.seconds || 0,
      };
    });

    return NextResponse.json({ requests });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Moderator access required",
      },
      { status: 403 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const moderator = await requireModerator(request);
    const body = await request.json();
    const requestId =
      typeof body.requestId === "string" && /^[\w-]{1,160}$/.test(body.requestId)
        ? body.requestId
        : "";
    const status = ["paid", "rejected"].includes(body.status)
      ? body.status
      : "";
    const transferReference = String(body.transferReference || "")
      .trim()
      .slice(0, 120);
    const note = String(body.note || "").trim().slice(0, 300);

    if (!requestId || !status) {
      return NextResponse.json(
        { error: "Invalid payout action" },
        { status: 400 },
      );
    }

    const { db } = services();
    const ref = db.collection("payoutRequests").doc(requestId);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json(
        { error: "Payout request not found" },
        { status: 404 },
      );
    }

    await ref.update({
      status,
      transferReference,
      note,
      processedBy: moderator.uid,
      processedAt: Timestamp.now(),
    });

    return NextResponse.json({ updated: true, status });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Could not update payout",
      },
      { status: 403 },
    );
  }
}
