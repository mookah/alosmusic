import { NextRequest, NextResponse } from "next/server";
import { requireUser, services } from "@/lib/server-services";
import { verifyPurchase } from "@/lib/payments";

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const { transactionId, reference } = await request.json();
    if (!/^alos_[\w-]+$/.test(reference || ""))
      return NextResponse.json({ error: "Invalid order" }, { status: 400 });
    const order = await services().db.collection("orders").doc(reference).get();
    if (order.data()?.uid !== user.uid)
      return NextResponse.json({ error: "Order unavailable" }, { status: 403 });
    const result = await verifyPurchase(String(transactionId));
    if (result.orderId !== reference || result.uid !== user.uid)
      return NextResponse.json({ error: "Order mismatch" }, { status: 409 });
    return NextResponse.json({
      songId: result.songId,
      artistId: result.artistId,
      type: result.type,
      amountMinor: result.amountMinor,
      currency: result.currency,
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "Payment has not been confirmed. You can retry verification without paying again.",
      },
      { status: 409 },
    );
  }
}
