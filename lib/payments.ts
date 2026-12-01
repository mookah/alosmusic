import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { services } from "./server-services";
import { publishable } from "./content-policy";

export async function verifyPurchase(transactionId: string) {
  if (!/^\d{1,20}$/.test(transactionId) || !process.env.FLW_SECRET_KEY)
    throw new Error("Payment verification unavailable");
  const response = await fetch(
    `https://api.flutterwave.com/v3/transactions/${transactionId}/verify`,
    {
      headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    },
  );
  const payload = await response.json();
  const payment = payload.data;
  if (
    !response.ok ||
    payload.status !== "success" ||
    payment?.status !== "successful"
  )
    throw new Error("Payment is not confirmed");
  if (
    typeof payment.tx_ref !== "string" ||
    !/^alos_[\w-]+$/.test(payment.tx_ref)
  )
    throw new Error("Invalid purchase reference");
  const { db } = services();
  return db.runTransaction(async (transaction) => {
    const orderRef = db.collection("orders").doc(payment.tx_ref);
    const orderSnap = await transaction.get(orderRef);
    const order = orderSnap.data();
    if (
      !order ||
      order.currency !== payment.currency ||
      Math.round(Number(payment.amount) * 100) !== order.amountMinor ||
      payment.customer?.email?.toLowerCase() !== order.email.toLowerCase()
    )
      throw new Error("Payment does not match this order");
    if (order.status === "paid")
      return {
        orderId: orderSnap.id,
        songId: order.songId || "",
        artistId: order.artistId || "",
        uid: order.uid,
        type: order.type || "sale",
        amountMinor: order.amountMinor,
        currency: order.currency,
      };

    const earned = Math.round(
      (order.amountMinor * order.artistShareBps) / 10000,
    );

    if (order.type === "tip") {
      transaction.update(orderRef, {
        status: "paid",
        providerTransactionId: String(payment.id),
        paidAt: Timestamp.now(),
        artistRevenueMinor: earned,
      });
      transaction.set(db.collection("artistLedger").doc(orderSnap.id), {
        artistId: order.artistId,
        songId: order.songId || "",
        type: "tip",
        currency: order.currency,
        grossMinor: order.amountMinor,
        artistRevenueMinor: earned,
        donorNote: order.donorNote || "",
        createdAt: Timestamp.now(),
      });
      return {
        orderId: orderSnap.id,
        songId: order.songId || "",
        artistId: order.artistId,
        uid: order.uid,
        type: "tip",
        amountMinor: order.amountMinor,
        currency: order.currency,
      };
    }

    const songRef = db.collection("songs").doc(order.songId);
    const song = await transaction.get(songRef);
    if (
      !song.exists ||
      !publishable(song.data()!) ||
      !song.data()?.premiumEnabled
    )
      throw new Error("Release needs reconciliation before delivery");

    transaction.update(orderRef, {
      status: "paid",
      providerTransactionId: String(payment.id),
      paidAt: Timestamp.now(),
      artistRevenueMinor: earned,
    });
    transaction.set(
      db
        .collection("users")
        .doc(order.uid)
        .collection("purchases")
        .doc(order.songId),
      {
        orderId: orderSnap.id,
        songId: order.songId,
        purchasedAt: Timestamp.now(),
      },
    );
    transaction.set(db.collection("artistLedger").doc(orderSnap.id), {
      artistId: order.artistId,
      songId: order.songId,
      type: "sale",
      currency: order.currency,
      grossMinor: order.amountMinor,
      artistRevenueMinor: earned,
      createdAt: Timestamp.now(),
    });
    transaction.update(songRef, {
      sales: FieldValue.increment(1),
      revenueMinor: FieldValue.increment(earned),
      revenueCurrency: order.currency,
    });
    return {
      orderId: orderSnap.id,
      songId: order.songId,
      artistId: order.artistId,
      uid: order.uid,
      type: "sale",
      amountMinor: order.amountMinor,
      currency: order.currency,
    };
  });
}
