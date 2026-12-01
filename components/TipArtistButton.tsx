"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  CreditCard,
  HeartHandshake,
  Landmark,
  Loader2,
  Smartphone,
  X,
} from "lucide-react";
import { auth } from "@/lib/firebase-client";
import {
  CURRENCY_META,
  formatMoney,
  SUPPORTED_CURRENCIES,
  type SupportedCurrency,
} from "@/lib/african-payments";

export default function TipArtistButton({
  artistId,
  artistName,
  songId,
  compact = false,
}: {
  artistId?: string;
  artistName: string;
  songId?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [currency, setCurrency] = useState<SupportedCurrency>("ZMW");
  const [amountMajor, setAmountMajor] = useState<number>(25);
  const [method, setMethod] = useState<string>("mobilemoneyzambia");
  const [donorNote, setDonorNote] = useState("");
  const [paymentsReady, setPaymentsReady] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const meta = CURRENCY_META[currency];

  useEffect(() => {
    setAmountMajor(meta.tipPresetsMajor[1] ?? meta.tipPresetsMajor[0]);
    setMethod(meta.methods[0]?.id || "card");
  }, [currency, meta]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setMessage("");
    void fetch("/api/tips")
      .then((res) => res.json())
      .then((data) => {
        if (active) setPaymentsReady(Boolean(data.paymentsReady));
      })
      .catch(() => {
        if (active) setPaymentsReady(false);
      });
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      active = false;
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!artistId) return null;

  async function sendTip() {
    const user = auth.currentUser;
    if (!user) {
      setMessage("Please sign in first to send support.");
      return;
    }
    const minor = Math.round(Number(amountMajor) * 100);
    if (!Number.isFinite(minor) || minor < meta.minTipMinor) {
      setMessage(
        `Minimum support is ${formatMoney(currency, meta.minTipMinor)}.`,
      );
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/tips", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          artistId,
          artistName,
          songId,
          amountMinor: minor,
          currency,
          method,
          donorNote,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.url) {
        throw new Error(data.error || "Support checkout unavailable.");
      }
      window.location.assign(data.url);
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Could not start payment.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-2 rounded-full border border-[#60e1c1]/35 bg-[#60e1c1]/12 font-bold text-[#60e1c1] transition hover:bg-[#60e1c1]/22 ${
          compact ? "px-3.5 py-2 text-xs" : "px-5 py-2.5 text-sm"
        }`}
      >
        <HeartHandshake size={compact ? 15 : 17} />
        <span>Bless Artist</span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[125] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
            onClick={(event) => {
              if (event.target === event.currentTarget) setOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Bless ${artistName}`}
              className="w-full max-w-md overflow-hidden rounded-[28px] border border-white/15 bg-[#1b111c] p-6 text-white shadow-[0_32px_90px_rgba(0,0,0,0.8)]"
            >
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#60e1c1]">
                  <HeartHandshake size={15} />
                  Support Gospel Ministry
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close support dialog"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/75 hover:bg-white/15"
                >
                  <X size={18} />
                </button>
              </div>

              <h2 className="mt-4 text-xl font-extrabold text-white">
                Bless {artistName}
              </h2>
              <p className="mt-1 text-xs leading-5 text-white/60">
                85% goes directly into {artistName}&apos;s Artist Studio earnings
                ledger via Mobile Money or Card.
              </p>

              {/* CURRENCY */}
              <div className="mt-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/50">
                  Currency / Region
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SUPPORTED_CURRENCIES.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setCurrency(code)}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                        currency === code
                          ? "bg-[#60e1c1] text-[#081b15]"
                          : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                      }`}
                    >
                      {code}
                    </button>
                  ))}
                </div>
              </div>

              {/* AMOUNT PRESETS */}
              <div className="mt-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/50">
                  Choose Amount ({currency})
                </span>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {meta.tipPresetsMajor.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmountMajor(preset)}
                      className={`rounded-xl py-2 text-xs font-extrabold tabular-nums transition ${
                        amountMajor === preset
                          ? "border border-[#60e1c1] bg-[#60e1c1]/20 text-[#60e1c1]"
                          : "border border-white/10 bg-black/30 text-white/80 hover:bg-white/10"
                      }`}
                    >
                      {preset.toLocaleString()}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={meta.minTipMinor / 100}
                  max={meta.maxTipMinor / 100}
                  step="any"
                  value={amountMajor}
                  onChange={(e) => setAmountMajor(Number(e.target.value))}
                  aria-label={`Custom amount in ${currency}`}
                  className="mt-2.5 w-full rounded-xl border border-white/15 bg-black/45 px-3.5 py-2.5 text-sm font-bold text-white outline-none focus:border-[#60e1c1]"
                />
              </div>

              {/* PAYMENT METHOD */}
              <div className="mt-4 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/50">
                  Payment Method
                </span>
                {meta.methods.map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${
                      method === opt.id
                        ? "border-[#60e1c1]/60 bg-[#60e1c1]/10"
                        : "border-white/10 bg-black/30 hover:bg-white/5"
                    }`}
                  >
                    <input
                      type="radio"
                      name="tip-method"
                      checked={method === opt.id}
                      onChange={() => setMethod(opt.id)}
                      className="accent-[#60e1c1]"
                    />
                    {opt.kind === "mobile_money" ? (
                      <Smartphone size={18} className="text-[#60e1c1]" />
                    ) : opt.kind === "bank" ? (
                      <Landmark size={18} className="text-sky-300" />
                    ) : (
                      <CreditCard size={18} className="text-sky-300" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white">
                        {opt.label}
                      </div>
                      <div className="text-[11px] text-white/50">
                        {opt.subtitle}
                      </div>
                    </div>
                  </label>
                ))}
              </div>

              <input
                type="text"
                maxLength={200}
                value={donorNote}
                onChange={(e) => setDonorNote(e.target.value)}
                placeholder="Optional blessing or encouragement note..."
                className="mt-3 w-full rounded-xl border border-white/15 bg-black/45 px-3.5 py-2.5 text-xs text-white outline-none placeholder:text-white/35 focus:border-[#60e1c1]"
              />

              {paymentsReady === false && (
                <p className="mt-3 rounded-xl border border-amber-300/25 bg-amber-300/10 p-3 text-xs text-amber-100">
                  Live Mobile Money &amp; Card checkout is opening soon. Check
                  back shortly to send blessings directly to artists!
                </p>
              )}

              {message && (
                <p
                  role="alert"
                  className="mt-3 rounded-xl border border-red-400/25 bg-red-400/10 p-3 text-xs text-red-200"
                >
                  {message}
                </p>
              )}

              <button
                type="button"
                disabled={busy || paymentsReady === false}
                onClick={() => void sendTip()}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#60e1c1] py-3 text-sm font-extrabold text-[#081b15] transition hover:bg-[#80f0d5] disabled:opacity-45"
              >
                {busy && <Loader2 size={16} className="animate-spin" />}
                {busy
                  ? "Opening secure payment..."
                  : `Send ${formatMoney(currency, Math.round((Number(amountMajor) || 0) * 100))}`}
              </button>

              {!auth.currentUser && (
                <div className="mt-3 text-center text-xs">
                  <Link href="/auth" className="text-[#60e1c1] hover:underline">
                    Sign in to continue &rarr;
                  </Link>
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
