"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  CheckCircle2,
  Clock3,
  Landmark,
  Loader2,
  Smartphone,
  Wallet,
} from "lucide-react";
import { formatMoney } from "@/lib/african-payments";

type PayoutRequest = {
  id: string;
  currency: string;
  amountMinor: number;
  status: string;
  channel: string;
  accountNumber: string;
  accountName: string;
  transferReference: string;
  note: string;
  createdAtSeconds: number;
};

type WalletData = {
  profile: {
    channel?: string;
    accountName?: string;
    accountNumber?: string;
    country?: string;
    bankName?: string;
  } | null;
  channels: string[];
  earned: Record<string, number>;
  pending: Record<string, number>;
  paid: Record<string, number>;
  available: Record<string, number>;
  requests: PayoutRequest[];
};

const DEFAULT_CHANNELS = [
  "MTN Mobile Money",
  "Airtel Money",
  "Zamtel Kwacha",
  "M-Pesa",
  "Telecel / Vodafone Cash",
  "Bank Transfer",
];

export default function ArtistPayoutWallet({ user }: { user: User }) {
  const [data, setData] = useState<WalletData | null>(null);
  const [loading, setLoading] = useState(true);
  const [channel, setChannel] = useState("MTN Mobile Money");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [country, setCountry] = useState("Zambia");
  const [bankName, setBankName] = useState("");
  const [currency, setCurrency] = useState("ZMW");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadWallet = useCallback(async () => {
    try {
      setLoading(true);
      const token = await user.getIdToken();
      const res = await fetch("/api/artist/payouts", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "Wallet unavailable");
      setData(payload);
      if (payload.profile) {
        if (payload.profile.channel) setChannel(payload.profile.channel);
        if (payload.profile.accountName)
          setAccountName(payload.profile.accountName);
        if (payload.profile.accountNumber)
          setAccountNumber(payload.profile.accountNumber);
        if (payload.profile.country) setCountry(payload.profile.country);
        if (payload.profile.bankName) setBankName(payload.profile.bankName);
      }
      const availableCurrencies = Object.keys(payload.available || {});
      if (availableCurrencies.length > 0) {
        setCurrency(availableCurrencies[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load wallet");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  async function savePayoutAccount(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setNotice("");
    setError("");
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/artist/payouts", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          channel,
          accountName,
          accountNumber,
          country,
          bankName,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error);
      setNotice("Payout Mobile Money / Bank account saved.");
      await loadWallet();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save payout account.",
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function requestWithdrawal(e: React.FormEvent) {
    e.preventDefault();
    setRequesting(true);
    setNotice("");
    setError("");
    try {
      const minor = Math.round(Number(withdrawAmount) * 100);
      const token = await user.getIdToken();
      const res = await fetch("/api/artist/payouts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currency, amountMinor: minor }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error);
      setWithdrawAmount("");
      setNotice(
        "Withdrawal request submitted! Our finance team will process it to your saved Mobile Money or Bank account.",
      );
      await loadWallet();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not submit withdrawal request.",
      );
    } finally {
      setRequesting(false);
    }
  }

  const availableMinor = data?.available?.[currency] || 0;
  const pendingMinor = data?.pending?.[currency] || 0;
  const paidMinor = data?.paid?.[currency] || 0;
  const channels = data?.channels || DEFAULT_CHANNELS;

  return (
    <section className="overflow-hidden rounded-[28px] border border-[#60e1c1]/20 bg-[#131015] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#60e1c1]/15 text-[#60e1c1]">
            <Wallet size={20} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">
              Artist Payout Wallet (Mobile Money &amp; Bank)
            </h2>
            <p className="text-xs text-white/55">
              Save your MTN MoMo, Airtel Money, Zamtel, M-Pesa, or Bank details
              and request withdrawals anytime.
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-xs text-white/60">
          <Loader2 size={16} className="animate-spin text-[#60e1c1]" />
          Loading wallet balances...
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {/* BALANCE STRIP */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#60e1c1]/25 bg-[#60e1c1]/10 p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-200/75">
                Available to Withdraw
              </div>
              <div className="mt-2 text-2xl font-black tabular-nums text-white">
                {formatMoney(currency, availableMinor)}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-white/50">
                Pending Payouts
              </div>
              <div className="mt-2 text-2xl font-black tabular-nums text-amber-200">
                {formatMoney(currency, pendingMinor)}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-white/50">
                Total Paid Out
              </div>
              <div className="mt-2 text-2xl font-black tabular-nums text-white">
                {formatMoney(currency, paidMinor)}
              </div>
            </div>
          </div>

          {notice && (
            <div className="rounded-xl border border-[#60e1c1]/30 bg-[#60e1c1]/10 px-4 py-3 text-xs font-medium text-emerald-100">
              {notice}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-xs font-medium text-red-200">
              {error}
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            {/* PAYOUT ACCOUNT FORM */}
            <form
              onSubmit={savePayoutAccount}
              className="space-y-3 rounded-2xl border border-white/10 bg-black/25 p-5"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Smartphone size={16} className="text-[#60e1c1]" />
                1. Payout Receiving Account
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-[11px] text-white/55">Channel</span>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-xs text-white outline-none focus:border-[#60e1c1]"
                  >
                    {channels.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-white/55">Country</span>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-xs text-white outline-none focus:border-[#60e1c1]"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] text-white/55">
                  Registered Account / Full Name
                </span>
                <input
                  type="text"
                  required
                  placeholder="Exact name registered on Mobile Money / Bank"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-xs text-white outline-none focus:border-[#60e1c1]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-white/55">
                  Mobile Money Number or Bank Account Number
                </span>
                <input
                  type="text"
                  required
                  placeholder="e.g., +260 97X XXX XXX"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-xs text-white outline-none focus:border-[#60e1c1]"
                />
              </label>
              {channel === "Bank Transfer" && (
                <label className="block space-y-1">
                  <span className="text-[11px] text-white/55">Bank Name</span>
                  <input
                    type="text"
                    placeholder="e.g., Zanaco, FNB, Absa, Stanbic"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-xs text-white outline-none focus:border-[#60e1c1]"
                  />
                </label>
              )}
              <button
                type="submit"
                disabled={savingProfile}
                className="rounded-full border border-[#60e1c1]/40 bg-[#60e1c1]/15 px-5 py-2 text-xs font-bold text-[#60e1c1] transition hover:bg-[#60e1c1]/25 disabled:opacity-50"
              >
                {savingProfile ? "Saving..." : "Save Payout Details"}
              </button>
            </form>

            {/* WITHDRAWAL FORM */}
            <form
              onSubmit={requestWithdrawal}
              className="flex flex-col justify-between space-y-4 rounded-2xl border border-white/10 bg-black/25 p-5"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Landmark size={16} className="text-[#60e1c1]" />
                  2. Request Withdrawal
                </div>
                <p className="text-xs leading-5 text-white/55">
                  Withdraw available earnings from master sales, fan blessings,
                  and settled direct campaigns.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-white/55">Currency</span>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-xs text-white outline-none focus:border-[#60e1c1]"
                    >
                      {["ZMW", "KES", "NGN", "GHS", "ZAR", "TZS", "UGX", "USD"].map(
                        (c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-white/55">
                      Amount ({currency})
                    </span>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      placeholder={(availableMinor / 100).toFixed(2)}
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-xs font-bold text-white outline-none focus:border-[#60e1c1]"
                    />
                  </label>
                </div>
              </div>

              <button
                type="submit"
                disabled={requesting || availableMinor < 100 || !data?.profile}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#60e1c1] py-3 text-xs font-extrabold text-[#081b15] transition hover:bg-[#80f0d5] disabled:opacity-40"
              >
                {requesting
                  ? "Submitting request..."
                  : availableMinor < 100
                    ? "Earn sales or tips to unlock withdrawal"
                    : "Submit Payout Request"}
              </button>
            </form>
          </div>

          {/* PAYOUT HISTORY */}
          {data?.requests && data.requests.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-white/50">
                Payout History
              </div>
              {data.requests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">
                      {formatMoney(req.currency, req.amountMinor)} &rarr;{" "}
                      {req.channel} ({req.accountNumber})
                    </div>
                    {req.transferReference && (
                      <div className="text-[11px] text-white/50">
                        Ref: {req.transferReference}
                      </div>
                    )}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                      req.status === "paid"
                        ? "bg-emerald-400/15 text-emerald-200"
                        : req.status === "rejected"
                          ? "bg-red-400/15 text-red-200"
                          : "bg-amber-400/15 text-amber-200"
                    }`}
                  >
                    {req.status === "paid" ? (
                      <CheckCircle2 size={12} />
                    ) : (
                      <Clock3 size={12} />
                    )}
                    {req.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
