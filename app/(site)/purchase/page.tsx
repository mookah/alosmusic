"use client";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import Link from "next/link";
import SiteShell from "@/components/Site/SiteShell";
import { auth } from "@/lib/firebase-client";
export default function PurchasePage() {
  const [message, setMessage] = useState("Checking your payment..."),
    [songId, setSongId] = useState(""),
    [retry, setRetry] = useState(0);
  useEffect(
    () =>
      onAuthStateChanged(auth, async (user) => {
        if (!user) {
          setMessage("Sign in to confirm your purchase.");
          return;
        }
        const params = new URLSearchParams(window.location.search);
        if (!params.get("transaction_id") || !params.get("tx_ref")) {
          setMessage("No payment reference was supplied.");
          return;
        }
        try {
          setMessage("Checking your payment...");
          const response = await fetch("/api/payments/verify", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${await user.getIdToken()}`,
            },
            body: JSON.stringify({
              transactionId: params.get("transaction_id"),
              reference: params.get("tx_ref"),
            }),
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error);
          setSongId(data.songId);
          setMessage("Payment confirmed. Your high-quality edition is ready.");
        } catch (error) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Payment has not been confirmed.",
          );
        }
      }),
    [retry],
  );
  async function download() {
    if (!auth.currentUser) return;
    const response = await fetch(
      `/api/download?song=${encodeURIComponent(songId)}&quality=master`,
      {
        headers: {
          Authorization: `Bearer ${await auth.currentUser.getIdToken()}`,
        },
      },
    );
    const data = await response.json();
    if (response.ok) window.location.assign(data.url);
    else setMessage(data.error);
  }
  return (
    <SiteShell title="Your purchase">
      <section className="purchase-result">
        <h1>
          {songId ? "Thank you for supporting gospel music" : "Your purchase"}
        </h1>
        <p role="status">{message}</p>
        {songId ? (
          <button className="music-primary" onClick={() => void download()}>
            Download high-quality edition
          </button>
        ) : (
          <button
            className="music-primary"
            onClick={() => setRetry((value) => value + 1)}
          >
            Check payment again
          </button>
        )}
        <Link href="/browse">Return to music</Link>
      </section>
    </SiteShell>
  );
}
