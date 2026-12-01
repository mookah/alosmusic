"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import Link from "next/link";
import { CheckCircle2, Download, HeartHandshake } from "lucide-react";
import SiteShell from "@/components/Site/SiteShell";
import { auth } from "@/lib/firebase-client";
import { trackPurchaseConversion } from "@/lib/analytics";

export default function PurchasePage() {
  const [message, setMessage] = useState("Checking your payment...");
  const [songId, setSongId] = useState("");
  const [artistId, setArtistId] = useState("");
  const [orderType, setOrderType] = useState<"sale" | "tip">("sale");
  const [confirmed, setConfirmed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(
    () =>
      onAuthStateChanged(auth, async (user) => {
        if (!user) {
          setMessage("Sign in to confirm your payment.");
          return;
        }
        const params = new URLSearchParams(window.location.search);
        const txId = params.get("transaction_id");
        const txRef = params.get("tx_ref");
        if (!txId || !txRef) {
          setMessage("No payment reference was supplied.");
          return;
        }
        try {
          setMessage("Verifying your payment securely...");
          const response = await fetch("/api/payments/verify", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${await user.getIdToken()}`,
            },
            body: JSON.stringify({
              transactionId: txId,
              reference: txRef,
            }),
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error);

          const resolvedType: "sale" | "tip" =
            data.type === "tip" ? "tip" : "sale";
          setOrderType(resolvedType);
          setSongId(data.songId || "");
          setArtistId(data.artistId || "");
          setConfirmed(true);
          setMessage(
            resolvedType === "tip"
              ? "Thank you! Your blessing has been credited to the artist's ledger."
              : "Payment confirmed! Your studio-quality lossless edition is ready to download.",
          );

          if (Number.isFinite(data.amountMinor) && data.currency) {
            trackPurchaseConversion({
              transactionId: txRef,
              value: data.amountMinor / 100,
              currency: data.currency,
              itemType: resolvedType,
            });
          }
        } catch (error) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Payment has not been confirmed yet.",
          );
        }
      }),
    [retry],
  );

  async function download() {
    if (!auth.currentUser || !songId) return;
    const response = await fetch(
      `/api/download?song=${encodeURIComponent(songId)}&quality=master`,
      {
        headers: {
          Authorization: `Bearer ${await auth.currentUser.getIdToken()}`,
        },
      },
    );
    const data = await response.json();
    if (response.ok && data.url) window.location.assign(data.url);
    else setMessage(data.error || "Download unavailable right now.");
  }

  return (
    <SiteShell title="Payment Confirmation" showTitle={false}>
      <section className="mx-auto max-w-xl rounded-[28px] border border-white/10 bg-white/[0.04] p-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#60e1c1]/15 text-[#60e1c1]">
          {orderType === "tip" ? (
            <HeartHandshake size={30} />
          ) : (
            <CheckCircle2 size={30} />
          )}
        </div>
        <h1 className="mt-5 text-2xl font-extrabold text-white">
          {confirmed
            ? orderType === "tip"
              ? "Thank you for blessing this artist!"
              : "Thank you for supporting gospel music"
            : "Your Payment"}
        </h1>
        <p role="status" className="mt-3 text-sm leading-6 text-white/70">
          {message}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {confirmed && orderType === "sale" && songId ? (
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-full bg-[#60e1c1] px-6 py-3 text-sm font-extrabold text-[#081b15] transition hover:bg-[#80f0d5]"
              onClick={() => void download()}
            >
              <Download size={16} />
              Download Lossless Master
            </button>
          ) : confirmed && orderType === "tip" && artistId ? (
            <Link
              href={`/artist/${encodeURIComponent(artistId)}`}
              className="inline-flex items-center gap-2 rounded-full bg-[#60e1c1] px-6 py-3 text-sm font-extrabold text-[#081b15]"
            >
              Return to Artist Profile
            </Link>
          ) : (
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-full bg-[#60e1c1] px-6 py-3 text-sm font-extrabold text-[#081b15]"
              onClick={() => setRetry((value) => value + 1)}
            >
              Check payment again
            </button>
          )}
          <Link
            href="/browse"
            className="rounded-full border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
          >
            Browse Music
          </Link>
        </div>
      </section>
    </SiteShell>
  );
}
