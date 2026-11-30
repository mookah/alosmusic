import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { verifyPurchase } from "@/lib/payments";

function verifyFlutterwaveSignature(
  request: NextRequest,
  raw: string,
  secret: string,
) {
  // Flutterwave v4 sends base64 HMAC-SHA256 in `flutterwave-signature`.
  const hmacHeader = request.headers.get("flutterwave-signature") || "";
  if (hmacHeader) {
    const expected = createHmac("sha256", secret).update(raw).digest("base64");
    const a = Buffer.from(hmacHeader);
    const b = Buffer.from(expected);
    if (a.length === b.length && timingSafeEqual(a, b)) return true;
  }

  // Flutterwave v3 sends the configured secret hash in `verif-hash`.
  const verifHash = request.headers.get("verif-hash") || "";
  if (verifHash) {
    const a = Buffer.from(verifHash);
    const b = Buffer.from(secret);
    if (a.length === b.length && timingSafeEqual(a, b)) return true;
  }

  return false;
}

export async function POST(request: NextRequest) {
  const secret = process.env.FLW_WEBHOOK_SECRET;
  if (!secret)
    return NextResponse.json(
      { error: "Webhook not configured" },
      { status: 503 },
    );
  const raw = await request.text();
  if (!verifyFlutterwaveSignature(request, raw, secret))
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  try {
    const event = JSON.parse(raw);
    if (
      event.event === "charge.completed" &&
      event.data?.status === "successful"
    )
      await verifyPurchase(String(event.data.id));
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json(
      { error: "Payment awaits verification" },
      { status: 503 },
    );
  }
}
