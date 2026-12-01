"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  AlertCircle,
  BarChart3,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Music2,
  Play,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import SiteShell from "@/components/Site/SiteShell";
import AdminReviewsPanel from "@/components/AdminReviewsPanel";
import { auth } from "@/lib/firebase-client";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

type CurrencyTotals = Record<string, number>;

type AdminData = {
  summary: {
    totalSongs: number;
    liveSongs: number;
    pendingSongs: number;
    rejectedSongs: number;
    totalPlays: number;
    totalArtists: number;
    openReports: number;
    totalGrossByCurrency: CurrencyTotals;
    totalArtistRevenueByCurrency: CurrencyTotals;
    totalPlatformRevenueByCurrency: CurrencyTotals;
  };
  uploads: {
    years: string[];
    byYear: Record<string, number>;
    byYearMonth: Record<string, number[]>;
    byDate: { date: string; total: number; live: number; pending: number }[];
  };
  artists: {
    artistId: string;
    artistName: string;
    songsCount: number;
    liveSongs: number;
    totalPlays: number;
    salesCount: number;
    adCount: number;
    grossByCurrency: CurrencyTotals;
    artistRevenueByCurrency: CurrencyTotals;
    platformRevenueByCurrency: CurrencyTotals;
  }[];
  readiness: {
    adsenseConfigured: boolean;
    flutterwaveConfigured: boolean;
    adSettlementConfigured: boolean;
    siteUrlConfigured: boolean;
    geminiAiConfigured: boolean;
  };
};

function formatCurrencyTotals(totals: CurrencyTotals) {
  const entries = Object.entries(totals);
  if (!entries.length) return "ZMW 0.00";
  return entries
    .map(([currency, minor]) =>
      new Intl.NumberFormat("en", {
        style: "currency",
        currency,
      }).format(minor / 100),
    )
    .join(" / ");
}

export default function AdminDashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [artistQuery, setArtistQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [payoutRequests, setPayoutRequests] = useState<
    {
      id: string;
      artistName: string;
      currency: string;
      amountMinor: number;
      channel: string;
      accountNumber: string;
      accountName: string;
      status: string;
    }[]
  >([]);
  const [payoutBusy, setPayoutBusy] = useState("");

  useEffect(() => {
    return onAuthStateChanged(auth, async (current) => {
      setUser(current);
      setData(null);
      setError("");
      if (!current) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const token = await current.getIdToken();
        const response = await fetch("/api/admin/overview", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error || "Admin access required");
        }
        setData(payload);
        if (payload.uploads?.years?.length) {
          setSelectedYear(payload.uploads.years[0]);
        }
        const payoutsRes = await fetch("/api/admin/payouts", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (payoutsRes.ok) {
          const payoutsJson = await payoutsRes.json();
          setPayoutRequests(payoutsJson.requests || []);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load admin dashboard.",
        );
      } finally {
        setLoading(false);
      }
    });
  }, []);

  const monthlyCounts = useMemo(() => {
    if (!data || !selectedYear) return Array.from({ length: 12 }, () => 0);
    return data.uploads.byYearMonth[selectedYear] || Array.from({ length: 12 }, () => 0);
  }, [data, selectedYear]);

  const maxMonthly = useMemo(
    () => Math.max(1, ...monthlyCounts),
    [monthlyCounts],
  );

  const filteredDates = useMemo(() => {
    if (!data) return [];
    return data.uploads.byDate.filter((item) => {
      if (selectedYear && !item.date.startsWith(selectedYear)) return false;
      if (dateFilter && !item.date.includes(dateFilter.trim())) return false;
      return true;
    });
  }, [data, selectedYear, dateFilter]);

  const filteredArtists = useMemo(() => {
    if (!data) return [];
    const term = artistQuery.trim().toLowerCase();
    if (!term) return data.artists;
    return data.artists.filter((artist) =>
      artist.artistName.toLowerCase().includes(term),
    );
  }, [data, artistQuery]);

  async function handlePayoutDecision(
    requestId: string,
    status: "paid" | "rejected",
  ) {
    if (!user) return;
    const transferReference =
      status === "paid"
        ? window.prompt("Enter Mobile Money / Bank transfer reference:") || ""
        : "";
    if (status === "paid" && !transferReference.trim()) return;
    setPayoutBusy(requestId);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/payouts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ requestId, status, transferReference }),
      });
      if (res.ok) {
        setPayoutRequests((prev) =>
          prev.map((req) =>
            req.id === requestId ? { ...req, status } : req,
          ),
        );
      }
    } finally {
      setPayoutBusy("");
    }
  }

  function exportArtistsCsv() {
    if (!data) return;
    const rows = [
      [
        "Artist ID",
        "Artist Name",
        "Songs",
        "Live Songs",
        "Verified Plays",
        "Sales Count",
        "Ad Events",
        "Artist Revenue",
        "Gross Revenue",
      ],
      ...data.artists.map((a) => [
        a.artistId,
        `"${a.artistName.replace(/"/g, '""')}"`,
        String(a.songsCount),
        String(a.liveSongs),
        String(a.totalPlays),
        String(a.salesCount),
        String(a.adCount),
        `"${formatCurrencyTotals(a.artistRevenueByCurrency)}"`,
        `"${formatCurrencyTotals(a.grossByCurrency)}"`,
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `alosmusic-artist-revenue-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <SiteShell title="Admin Analytics" showTitle={false}>
      <div className="mx-auto max-w-6xl space-y-8 pb-24">
        {/* HERO */}
        <section className="relative overflow-hidden rounded-[30px] border border-white/10 bg-gradient-to-br from-[#371731] via-[#1a0f1a] to-[#0f0a0f] p-6 md:p-8">
          <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[#60e1c1]/15 blur-[100px]" />
          <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#60e1c1]/25 bg-[#60e1c1]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#60e1c1]">
                <ShieldCheck size={14} />
                ALOSMusic Executive Console
              </div>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white md:text-4xl">
                Platform Analytics &amp; Artist Revenue
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-white/60">
                Track songs uploaded by date and year, audit revenue earned per
                artist, and monitor monetization &amp; Google Ads readiness.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/moderation"
                className="inline-flex items-center gap-2 rounded-full bg-[#60e1c1] px-5 py-2.5 text-xs font-extrabold text-[#081b15] transition hover:bg-[#80f0d5]"
              >
                <ShieldCheck size={15} />
                Moderation Queue
                {data && data.summary.pendingSongs > 0 && (
                  <span className="rounded-full bg-[#081b15] px-2 py-0.5 text-[10px] text-[#60e1c1]">
                    {data.summary.pendingSongs}
                  </span>
                )}
              </Link>
              {data && (
                <button
                  type="button"
                  onClick={exportArtistsCsv}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"
                >
                  <Download size={14} />
                  Export Revenue CSV
                </button>
              )}
            </div>
          </div>
        </section>

        {loading ? (
          <div className="flex min-h-[260px] items-center justify-center rounded-[26px] border border-white/10 bg-white/[0.03] text-sm text-white/65">
            <Loader2 size={18} className="mr-2.5 animate-spin text-[#60e1c1]" />
            Loading executive metrics...
          </div>
        ) : !user ? (
          <div className="rounded-[26px] border border-white/10 bg-white/[0.03] p-8 text-center">
            <ShieldCheck size={34} className="mx-auto text-[#60e1c1]" />
            <h2 className="mt-3 text-xl font-bold text-white">
              Admin sign-in required
            </h2>
            <p className="mt-2 text-sm text-white/60">
              Sign in with an account that holds Firebase Admin or Moderator custom claims.
            </p>
            <Link
              href="/auth"
              className="mt-5 inline-flex rounded-full bg-[#60e1c1] px-6 py-2.5 text-xs font-bold text-[#081b15]"
            >
              Sign in
            </Link>
          </div>
        ) : error || !data ? (
          <div className="rounded-[26px] border border-red-400/25 bg-red-400/10 p-6 text-sm text-red-200">
            <div className="flex items-center gap-2 font-bold">
              <AlertCircle size={18} />
              {error || "Admin access unavailable"}
            </div>
            <p className="mt-2 text-xs text-red-100/80">
              Ensure your account has Firebase custom claim{" "}
              <code>admin: true</code> or <code>moderator: true</code> configured
              via Firebase Admin SDK.
            </p>
          </div>
        ) : (
          <>
            {/* KPI STRIP */}
            <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
              <div className="rounded-[22px] border border-white/10 bg-white/[0.03] p-5">
                <div className="flex items-center justify-between text-xs text-white/50">
                  <span>Total Songs</span>
                  <Music2 size={16} className="text-[#60e1c1]" />
                </div>
                <div className="mt-4 text-3xl font-black tabular-nums text-white">
                  {data.summary.totalSongs.toLocaleString()}
                </div>
                <div className="mt-1 text-[11px] text-white/45">
                  {data.summary.liveSongs} live &bull; {data.summary.pendingSongs} pending
                </div>
              </div>

              <div className="rounded-[22px] border border-white/10 bg-white/[0.03] p-5">
                <div className="flex items-center justify-between text-xs text-white/50">
                  <span>Verified Plays</span>
                  <Play size={16} className="text-sky-300" />
                </div>
                <div className="mt-4 text-3xl font-black tabular-nums text-white">
                  {data.summary.totalPlays.toLocaleString()}
                </div>
                <div className="mt-1 text-[11px] text-white/45">
                  Server-verified sessions
                </div>
              </div>

              <div className="rounded-[22px] border border-white/10 bg-white/[0.03] p-5">
                <div className="flex items-center justify-between text-xs text-white/50">
                  <span>Active Artists</span>
                  <Users size={16} className="text-purple-300" />
                </div>
                <div className="mt-4 text-3xl font-black tabular-nums text-white">
                  {data.summary.totalArtists.toLocaleString()}
                </div>
                <div className="mt-1 text-[11px] text-white/45">
                  {data.summary.openReports} open reports
                </div>
              </div>

              <div className="rounded-[22px] border border-[#60e1c1]/25 bg-[#60e1c1]/10 p-5">
                <div className="flex items-center justify-between text-xs text-emerald-100/80">
                  <span>Artist Earnings</span>
                  <Wallet size={16} className="text-[#60e1c1]" />
                </div>
                <div className="mt-4 text-2xl font-black tabular-nums text-white">
                  {formatCurrencyTotals(data.summary.totalArtistRevenueByCurrency)}
                </div>
                <div className="mt-1 text-[11px] text-emerald-200/70">
                  Credited to artist ledger
                </div>
              </div>

              <div className="rounded-[22px] border border-white/10 bg-white/[0.03] p-5">
                <div className="flex items-center justify-between text-xs text-white/50">
                  <span>Gross Volume</span>
                  <TrendingUp size={16} className="text-[#60e1c1]" />
                </div>
                <div className="mt-4 text-2xl font-black tabular-nums text-white">
                  {formatCurrencyTotals(data.summary.totalGrossByCurrency)}
                </div>
                <div className="mt-1 text-[11px] text-white/45">
                  Platform share:{" "}
                  {formatCurrencyTotals(data.summary.totalPlatformRevenueByCurrency)}
                </div>
              </div>
            </section>

            {/* SONGS UPLOADED BY YEAR & DATE */}
            <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-[26px] border border-white/10 bg-white/[0.03] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#60e1c1]">
                      <BarChart3 size={14} />
                      Catalog Growth
                    </div>
                    <h2 className="mt-1 text-xl font-bold text-white">
                      Songs Loaded by Year &amp; Month
                    </h2>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {data.uploads.years.map((year) => (
                      <button
                        key={year}
                        type="button"
                        onClick={() => setSelectedYear(year)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-bold tabular-nums transition ${
                          selectedYear === year
                            ? "bg-[#60e1c1] text-[#081b15]"
                            : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                        }`}
                      >
                        {year} ({data.uploads.byYear[year]})
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-6 grid h-52 grid-cols-12 items-end gap-2 rounded-2xl border border-white/10 bg-black/30 p-4">
                  {monthlyCounts.map((count, idx) => {
                    const heightPct = Math.max(
                      count > 0 ? 12 : 4,
                      Math.round((count / maxMonthly) * 100),
                    );
                    return (
                      <div
                        key={MONTHS[idx]}
                        className="flex h-full flex-col items-center justify-end gap-1.5"
                      >
                        <span className="text-[10px] font-bold tabular-nums text-white/70">
                          {count || ""}
                        </span>
                        <div className="flex w-full flex-1 items-end">
                          <div
                            title={`${MONTHS[idx]} ${selectedYear}: ${count} songs`}
                            className={`w-full rounded-t-lg transition-all ${
                              count > 0
                                ? "bg-gradient-to-t from-[#60e1c1] via-sky-400 to-fuchsia-300"
                                : "bg-white/10"
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-white/50">
                          {MONTHS[idx]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* DAILY UPLOAD LOG */}
              <div className="rounded-[26px] border border-white/10 bg-white/[0.03] p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                    <Calendar size={17} className="text-[#60e1c1]" />
                    Songs by Exact Date
                  </h2>
                  <input
                    type="text"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    placeholder="Filter YYYY-MM-DD"
                    className="w-36 rounded-lg border border-white/15 bg-black/45 px-2.5 py-1.5 text-xs text-white outline-none placeholder:text-white/35 focus:border-[#60e1c1]"
                  />
                </div>

                <div className="mt-4 max-h-60 space-y-2 overflow-y-auto pr-1">
                  {filteredDates.length === 0 ? (
                    <p className="text-xs text-white/50">
                      No upload dates recorded for this filter.
                    </p>
                  ) : (
                    filteredDates.map((row) => (
                      <div
                        key={row.date}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-xs"
                      >
                        <span className="font-semibold tabular-nums text-white">
                          {row.date}
                        </span>
                        <div className="flex items-center gap-3 tabular-nums">
                          <span className="font-bold text-[#60e1c1]">
                            {row.total} {row.total === 1 ? "song" : "songs"}
                          </span>
                          <span className="text-white/50">
                            {row.live} live / {row.pending} pending
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>

            {/* REVENUE PER ARTIST TABLE */}
            <section className="rounded-[26px] border border-white/10 bg-white/[0.03] p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#60e1c1]">
                    Artist Payout Ledger
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-white">
                    Total Revenue &amp; Plays per Artist
                  </h2>
                </div>
                <input
                  type="text"
                  value={artistQuery}
                  onChange={(e) => setArtistQuery(e.target.value)}
                  placeholder="Search artist..."
                  className="w-full rounded-xl border border-white/15 bg-black/45 px-4 py-2 text-xs text-white outline-none placeholder:text-white/35 focus:border-[#60e1c1] sm:w-64"
                />
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] uppercase tracking-[0.18em] text-white/45">
                      <th className="pb-3 font-semibold">Artist</th>
                      <th className="pb-3 font-semibold">Songs (Live)</th>
                      <th className="pb-3 font-semibold">Verified Plays</th>
                      <th className="pb-3 font-semibold">Sales / Ads</th>
                      <th className="pb-3 font-semibold">Artist Revenue</th>
                      <th className="pb-3 font-semibold">Gross Volume</th>
                      <th className="pb-3 text-right font-semibold">Profile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {filteredArtists.map((artist) => (
                      <tr
                        key={artist.artistId}
                        className="transition hover:bg-white/[0.03]"
                      >
                        <td className="py-3.5 font-bold text-white">
                          {artist.artistName}
                        </td>
                        <td className="py-3.5 tabular-nums text-white/75">
                          {artist.songsCount}{" "}
                          <span className="text-white/45">
                            ({artist.liveSongs} live)
                          </span>
                        </td>
                        <td className="py-3.5 tabular-nums font-semibold text-white">
                          {artist.totalPlays.toLocaleString()}
                        </td>
                        <td className="py-3.5 tabular-nums text-white/70">
                          {artist.salesCount} sales / {artist.adCount} ads
                        </td>
                        <td className="py-3.5 tabular-nums font-bold text-[#60e1c1]">
                          {formatCurrencyTotals(artist.artistRevenueByCurrency)}
                        </td>
                        <td className="py-3.5 tabular-nums text-white/75">
                          {formatCurrencyTotals(artist.grossByCurrency)}
                        </td>
                        <td className="py-3.5 text-right">
                          <Link
                            href={`/artist/${encodeURIComponent(artist.artistId)}`}
                            className="inline-flex items-center gap-1 text-[#60e1c1] hover:underline"
                          >
                            View <ExternalLink size={12} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* ARTIST PAYOUT REQUESTS QUEUE */}
            <section className="rounded-[26px] border border-white/10 bg-white/[0.03] p-6">
              <h2 className="text-lg font-bold text-white">
                Artist Withdrawal Requests
              </h2>
              <p className="mt-1 text-xs text-white/55">
                Approve and record Mobile Money or Bank disbursements requested
                from Artist Studio.
              </p>
              {payoutRequests.length === 0 ? (
                <p className="mt-4 text-xs text-white/50">
                  No artist withdrawal requests yet.
                </p>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {payoutRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 p-4 text-xs"
                    >
                      <div>
                        <div className="font-bold text-white">
                          {req.artistName} &bull;{" "}
                          {formatCurrencyTotals({
                            [req.currency]: req.amountMinor,
                          })}
                        </div>
                        <div className="mt-0.5 text-white/55">
                          {req.channel} &bull; {req.accountName} (
                          {req.accountNumber})
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-bold uppercase text-white/80">
                          {req.status}
                        </span>
                        {req.status === "pending" && (
                          <>
                            <button
                              type="button"
                              disabled={payoutBusy === req.id}
                              onClick={() =>
                                void handlePayoutDecision(req.id, "paid")
                              }
                              className="rounded-full bg-[#60e1c1] px-3.5 py-1.5 text-[11px] font-bold text-[#081b15]"
                            >
                              Mark Paid
                            </button>
                            <button
                              type="button"
                              disabled={payoutBusy === req.id}
                              onClick={() =>
                                void handlePayoutDecision(req.id, "rejected")
                              }
                              className="rounded-full border border-red-400/30 bg-red-400/10 px-3 py-1.5 text-[11px] font-bold text-red-200"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* GOOGLE ADS & MONETIZATION READINESS */}
            <section className="rounded-[26px] border border-white/10 bg-white/[0.03] p-6">
              <h2 className="text-lg font-bold text-white">
                Google Ads &amp; Monetization Readiness
              </h2>
              <p className="mt-1 text-xs text-white/55">
                Live verification checklist before scaling Google Ads campaigns
                and paid promotions.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    label: "Google AdSense & /ads.txt",
                    ok: data.readiness.adsenseConfigured,
                    detail: "Publisher ID & seller record verified",
                  },
                  {
                    label: "Flutterwave Card & Mobile Money",
                    ok: data.readiness.flutterwaveConfigured,
                    detail: "Secret key & v3/v4 webhook secret",
                  },
                  {
                    label: "Direct Ad Settlement Signing",
                    ok: data.readiness.adSettlementConfigured,
                    detail: "AD_SETTLEMENT_SECRET configured",
                  },
                  {
                    label: "Production SITE_URL & SEO Sitemap",
                    ok: data.readiness.siteUrlConfigured,
                    detail: "/sitemap.xml, /robots.txt, JSON-LD live",
                  },
                  {
                    label: "Privacy, Terms & DMCA Pages",
                    ok: true,
                    detail: "Required by Google Ads & AdSense policies",
                  },
                  {
                    label: "ALOS AI Gemini Upgrade",
                    ok: data.readiness.geminiAiConfigured,
                    detail: data.readiness.geminiAiConfigured
                      ? "Gemini 2.5 Flash active"
                      : "Running built-in expert engine (add GEMINI_API_KEY to upgrade)",
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/25 p-4"
                  >
                    {item.ok ? (
                      <CheckCircle2
                        size={18}
                        className="mt-0.5 shrink-0 text-[#60e1c1]"
                      />
                    ) : (
                      <AlertCircle
                        size={18}
                        className="mt-0.5 shrink-0 text-amber-300"
                      />
                    )}
                    <div>
                      <div className="text-xs font-bold text-white">
                        {item.label}
                      </div>
                      <div className="mt-0.5 text-[11px] text-white/55">
                        {item.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* COMMUNITY RATINGS & REVIEWS MODERATION */}
            <AdminReviewsPanel user={user} />
          </>
        )}
      </div>
    </SiteShell>
  );
}
