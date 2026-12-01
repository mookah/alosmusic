"use client";
import SongDates from "@/components/SongDates";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  collection,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import {
  Upload,
  Share2,
  Music2,
  Play,
  Radio,
  Wallet,
  BadgeCheck,
  Download,
  Megaphone,
  Clock3,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
} from "lucide-react";

import SiteShell from "@/components/Site/SiteShell";
import ArtistPayoutWallet from "@/components/ArtistPayoutWallet";
import { auth, db } from "@/lib/firebase";
import {
  playCount,
  publishable,
} from "@/lib/content-policy";
import {
  shareMusic,
  MusicTrack,
} from "@/lib/music-library";

type Release = MusicTrack & {
  uid: string;
  status?: string;
  adRevenueEnabled?: boolean;
  monetizationEnabled?: boolean;
  premiumEnabled?: boolean;
  allowDownloads?: boolean;
  reviewNote?: string;
  copyrightStatus?: string;
  ownershipStatus?: string;
  createdAt?: {
    seconds?: number;
  };
};

type Entry = {
  currency: string;
  artistRevenueMinor: number;
  type: string;
};

function formatStatus(status?: string) {
  if (!status) return "Pending review";

  return status
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

function statusStyle(
  song: Release
) {
  if (publishable(song)) {
    return {
      label: "Published",
      className:
        "border-emerald-300/20 bg-emerald-300/10 text-emerald-200",
      icon: CheckCircle2,
    };
  }

  const status = (
    song.status || "pending_review"
  ).toLowerCase();

  if (
    status.includes("reject") ||
    status.includes("remove") ||
    status.includes("copyright")
  ) {
    return {
      label: formatStatus(
        song.status || "Review required"
      ),
      className:
        "border-red-400/20 bg-red-400/10 text-red-300",
      icon: AlertCircle,
    };
  }

  return {
    label: formatStatus(
      song.status || "Pending review"
    ),
    className:
      "border-amber-300/20 bg-amber-300/10 text-amber-200",
    icon: Clock3,
  };
}

export default function ArtistDashboardPage() {
  const [user, setUser] =
    useState<User | null>(null);

  const [songs, setSongs] =
    useState<Release[]>([]);

  const [ledger, setLedger] =
    useState<Entry[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [notice, setNotice] =
    useState("");

  const [updating, setUpdating] =
    useState<string[]>([]);

  async function preferences(
    song: Release,
    allowAds: boolean,
    allowDownloads: boolean
  ) {
    if (!user) return;

    setUpdating((ids) => [
      ...ids,
      song.id,
    ]);

    try {
      const response = await fetch(
        "/api/artist/preferences",
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/json",
            Authorization: `Bearer ${await user.getIdToken()}`,
          },
          body: JSON.stringify({
            songId: song.id,
            allowAds,
            allowDownloads,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(
          "Could not update permissions"
        );
      }

      setNotice(
        "Release permissions updated."
      );
    } catch {
      setNotice(
        "Couldn't update permissions. Please try again."
      );
    } finally {
      setUpdating((ids) =>
        ids.filter(
          (id) => id !== song.id
        )
      );
    }
  }

  useEffect(() => {
    let stopSongs = () => {};
    let stopLedger = () => {};

    const stopAuth =
      onAuthStateChanged(
        auth,
        (current) => {
          stopSongs();
          stopLedger();

          setUser(current);
          setSongs([]);
          setLedger([]);
          setError("");
          setLoading(
            Boolean(current)
          );

          if (!current) return;

          stopSongs = onSnapshot(
            query(
              collection(db, "songs"),
              where(
                "uid",
                "==",
                current.uid
              )
            ),
            (snapshot) => {
              setSongs(
                snapshot.docs
                  .map(
                    (doc) =>
                      ({
                        ...doc.data(),
                        id: doc.id,
                      }) as Release
                  )
                  .sort(
                    (a, b) =>
                      (b.createdAt
                        ?.seconds || 0) -
                      (a.createdAt
                        ?.seconds || 0)
                  )
              );

              setLoading(false);
            },
            () => {
              setError(
                "Your releases couldn't load. Check your connection and permissions."
              );

              setLoading(false);
            }
          );

          stopLedger = onSnapshot(
            query(
              collection(
                db,
                "artistLedger"
              ),
              where(
                "artistId",
                "==",
                current.uid
              )
            ),
            (snapshot) =>
              setLedger(
                snapshot.docs.map(
                  (doc) =>
                    doc.data() as Entry
                )
              ),
            () =>
              setError(
                "Earnings are unavailable. No estimated earnings are shown."
              )
          );
        }
      );

    return () => {
      stopAuth();
      stopSongs();
      stopLedger();
    };
  }, []);

  const earnings = useMemo(
    () =>
      ledger.reduce<
        Record<string, number>
      >((sum, entry) => {
        sum[entry.currency] =
          (sum[
            entry.currency
          ] || 0) +
          entry.artistRevenueMinor;

        return sum;
      }, {}),
    [ledger]
  );

  const totalPlays =
    useMemo(
      () =>
        songs.reduce(
          (sum, song) =>
            sum +
            playCount(song),
          0
        ),
      [songs]
    );

  const liveReleases =
    useMemo(
      () =>
        songs.filter(
          publishable
        ).length,
      [songs]
    );

  const adEligible =
    useMemo(
      () =>
        songs.filter(
          (song) =>
            song.adRevenueEnabled
        ).length,
      [songs]
    );

  const copyrightReview =
    useMemo(
      () =>
        songs.filter((song) => {
          const status = `${song.copyrightStatus || ""} ${song.ownershipStatus || ""} ${song.status || ""}`.toLowerCase();
          return status.includes("copyright") || status.includes("ownership") || status.includes("review");
        }).length,
      [songs]
    );

  const money = (
    currency: string,
    minor: number
  ) =>
    new Intl.NumberFormat(
      "en",
      {
        style: "currency",
        currency,
      }
    ).format(minor / 100);

  const earningsDisplay =
    Object.entries(earnings)
      .map(
        ([currency, minor]) =>
          money(currency, minor)
      )
      .join(" / ") ||
    "ZMW 0.00";

  return (
    <SiteShell
      title="Artist Dashboard"
      showTitle={false}
    >
      <div className="space-y-8 pb-28">

        {/* HERO */}
        <section className="relative overflow-hidden rounded-[30px] border border-white/10 bg-[#101010] p-6 md:p-8">
          <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-emerald-300/10 blur-[110px]" />

          <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-300/15 bg-emerald-300/10 px-3 py-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />

                <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-emerald-200">
                  Artist Studio
                </span>
              </div>

              <h1 className="text-3xl font-black tracking-tight text-white md:text-5xl">
                Your releases
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-white/50 md:text-base">
                Manage your music,
                review performance,
                control release
                permissions and follow
                your monetization activity
                on ALOSMusic.
              </p>
            </div>

            {user && (
              <Link
                href="/upload"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-300 px-5 py-3 text-sm font-semibold text-black transition hover:bg-emerald-200 active:scale-[0.98]"
              >
                <Upload size={17} />
                Upload release
              </Link>
            )}
          </div>
        </section>

        {/* NOT SIGNED IN */}
        {!user ? (
          <section className="flex min-h-[420px] flex-col items-center justify-center rounded-[28px] border border-white/10 bg-[#111111] px-6 text-center">
            <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-white/[0.05]">
              <Music2
                size={34}
                className="text-white/35"
              />
            </div>

            <h2 className="text-2xl font-bold text-white">
              Artist access
            </h2>

            <p className="mt-3 max-w-md text-sm leading-6 text-white/45">
              Sign in to access your
              artist dashboard, manage
              releases and view your
              music activity.
            </p>

            <Link
              href="/auth"
              className="mt-6 rounded-full bg-emerald-300 px-6 py-3 text-sm font-semibold text-black transition hover:bg-emerald-200"
            >
              Sign in
            </Link>
          </section>
        ) : (
          <>
            {/* MESSAGES */}
            {error && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-[20px] border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-200"
              >
                <AlertCircle
                  size={19}
                  className="mt-0.5 shrink-0"
                />

                <span>
                  {error}
                </span>
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="flex items-start gap-3 rounded-[20px] border border-emerald-300/20 bg-emerald-300/10 p-4 text-sm text-emerald-100"
              >
                <CheckCircle2
                  size={19}
                  className="mt-0.5 shrink-0"
                />

                <span>
                  {notice}
                </span>
              </div>
            )}

            {/* STATS */}
            <section>
              <div className="mb-5">
                <p className="text-sm uppercase tracking-[0.22em] text-emerald-300/70">
                  Overview
                </p>

                <h2 className="mt-2 text-2xl font-bold text-white">
                  Artist performance
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
                <div className="rounded-[24px] border border-white/10 bg-[#151515] p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-white/45">
                      Uploads
                    </span>

                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.05]">
                      <Upload
                        size={16}
                        className="text-white/55"
                      />
                    </div>
                  </div>

                  <strong className="mt-6 block text-3xl font-black text-white">
                    {songs.length}
                  </strong>
                </div>

                <div className="rounded-[24px] border border-white/10 bg-[#151515] p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-white/45">
                      Qualified plays
                    </span>

                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.05]">
                      <Play
                        size={16}
                        className="text-white/55"
                      />
                    </div>
                  </div>

                  <strong className="mt-6 block text-3xl font-black text-white">
                    {totalPlays.toLocaleString()}
                  </strong>
                </div>

                <div className="rounded-[24px] border border-white/10 bg-[#151515] p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-white/45">
                      Live releases
                    </span>

                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-300/10">
                      <Radio
                        size={16}
                        className="text-emerald-300"
                      />
                    </div>
                  </div>

                  <strong className="mt-6 block text-3xl font-black text-white">
                    {liveReleases}
                  </strong>
                </div>

                <div className="rounded-[24px] border border-emerald-300/15 bg-[linear-gradient(145deg,rgba(110,231,183,0.08),rgba(21,21,21,1))] p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-white/45">
                      Recorded earnings
                    </span>

                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-300/10">
                      <Wallet
                        size={16}
                        className="text-emerald-300"
                      />
                    </div>
                  </div>

                  <strong className="mt-6 block break-words text-2xl font-black text-white">
                    {earningsDisplay}
                  </strong>
                </div>

                <div className="rounded-[24px] border border-white/10 bg-[#151515] p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-white/45">
                      Verification
                    </span>

                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.05]">
                      <BadgeCheck
                        size={16}
                        className="text-white/55"
                      />
                    </div>
                  </div>

                  <strong className="mt-6 block text-sm font-semibold text-white">
                    Setup in progress
                  </strong>
                </div>

                <div className="rounded-[24px] border border-white/10 bg-[#151515] p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-white/45">
                      Copyright
                    </span>

                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-300/10">
                      <AlertCircle
                        size={16}
                        className="text-amber-200"
                      />
                    </div>
                  </div>

                  <strong className="mt-6 block text-3xl font-black text-white">
                    {copyrightReview}
                  </strong>

                  <span className="mt-1 block text-xs text-white/35">
                    review items
                  </span>
                </div>
              </div>
            </section>

            {/* MONETIZATION */}
            <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[#111111]">
              <div className="border-b border-white/10 p-5 md:p-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-300/10">
                    <Wallet
                      size={20}
                      className="text-emerald-300"
                    />
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-white">
                      Monetization
                    </h2>

                    <p className="mt-1 text-sm text-white/45">
                      Revenue and release
                      monetization controls.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-px bg-white/10 md:grid-cols-3">
                <div className="bg-[#151515] p-5 md:p-6">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.05]">
                    <BadgeCheck
                      size={18}
                      className="text-white/60"
                    />
                  </div>

                  <h3 className="font-semibold text-white">
                    Master sales
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-white/45">
                    Revenue from verified
                    purchases. Premium
                    masters require
                    approval.
                  </p>
                </div>

                <div className="bg-[#151515] p-5 md:p-6">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.05]">
                    <Megaphone
                      size={18}
                      className="text-white/60"
                    />
                  </div>

                  <h3 className="font-semibold text-white">
                    Ad revenue
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-white/45">
                    {adEligible} eligible{" "}
                    {adEligible === 1
                      ? "release"
                      : "releases"}
                    . Earnings appear
                    after verified
                    advertiser settlement.
                  </p>
                </div>

                <div className="bg-[#151515] p-5 md:p-6">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.05]">
                    <Upload
                      size={18}
                      className="text-white/60"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-white">
                      Artist upload
                      subscription
                    </h3>

                    <span className="rounded-full border border-emerald-300/15 bg-emerald-300/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-200">
                      Coming soon
                    </span>
                  </div>

                  <p className="mt-2 text-sm leading-6 text-white/45">
                    Uploads are free
                    during launch.
                  </p>
                </div>
              </div>

              <div className="border-t border-white/10 bg-black/20 px-5 py-4 text-xs leading-5 text-white/50 md:px-6">
                Track all verified master sales, fan blessings, and settled sponsorships below and withdraw to Mobile Money or Bank.
              </div>
            </section>

            {/* ARTIST PAYOUT WALLET */}
            <ArtistPayoutWallet user={user} />

            {/* CATALOG */}
            <section>
              <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-sm uppercase tracking-[0.22em] text-emerald-300/70">
                    Catalog
                  </p>

                  <h2 className="mt-2 text-2xl font-bold text-white">
                    Releases & review
                  </h2>
                </div>

                <Link
                  href="/upload"
                  className="inline-flex items-center gap-2 text-sm font-medium text-emerald-300 transition hover:text-emerald-200"
                >
                  Upload new release
                  <ExternalLink
                    size={15}
                  />
                </Link>
              </div>

              {loading ? (
                <div className="flex min-h-[220px] items-center justify-center rounded-[26px] border border-white/10 bg-[#111111]">
                  <div className="flex items-center gap-3 text-sm text-white/50">
                    <Loader2
                      size={18}
                      className="animate-spin text-emerald-300"
                    />
                    Loading releases...
                  </div>
                </div>
              ) : !songs.length ? (
                <div className="flex min-h-[300px] flex-col items-center justify-center rounded-[28px] border border-white/10 bg-[#111111] px-6 text-center">
                  <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-white/[0.05]">
                    <Music2
                      size={28}
                      className="text-white/35"
                    />
                  </div>

                  <h3 className="text-xl font-semibold text-white">
                    No releases yet
                  </h3>

                  <p className="mt-2 max-w-sm text-sm leading-6 text-white/45">
                    Upload your first
                    release to begin
                    building your
                    ALOSMusic catalog.
                  </p>

                  <Link
                    href="/upload"
                    className="mt-6 inline-flex items-center gap-2 rounded-full bg-emerald-300 px-5 py-3 text-sm font-semibold text-black transition hover:bg-emerald-200"
                  >
                    <Upload size={16} />
                    Upload music
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {songs.map((song) => {
                    const status =
                      statusStyle(song);

                    const StatusIcon =
                      status.icon;

                    const busy =
                      updating.includes(
                        song.id
                      );

                    return (
                      <article
                        key={song.id}
                        className="overflow-hidden rounded-[26px] border border-white/10 bg-[#151515] transition hover:border-white/15"
                      >
                        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start md:p-5">
                          {/* COVER */}
                          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-[20px] bg-white/[0.05] sm:h-28 sm:w-28">
                            <img
                              src={
                                song.coverURL ||
                                "/default-cover.jpg"
                              }
                              alt={
                                song.title ||
                                "Release cover"
                              }
                              className="h-full w-full object-cover"
                            />
                          </div>

                          {/* INFO */}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                              <div className="min-w-0">
                                <h3 className="truncate text-lg font-bold text-white md:text-xl">
                                  {song.title ||
                                    "Untitled"}
                                </h3>

                                <p className="mt-1 truncate text-sm text-white/45">
                                  {song.artist ||
                                    "Unknown Artist"}{" "}
                                  •{" "}
                                  {song.genre ||
                                    "Uncategorized"}
                                </p>
                              </div>

                              <div
                                className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${status.className}`}
                              >
                                <StatusIcon
                                  size={13}
                                />
                                {
                                  status.label
                                }
                              </div>
                            </div>

                            {/* RELEASE DATA */}
                            <div className="mt-4 flex flex-wrap gap-2">
                              <span className="rounded-full border border-white/10 bg-black/25 px-3 py-1.5 text-xs text-white/50">
                                {playCount(
                                  song
                                ).toLocaleString()}{" "}
                                plays
                              </span>

                              <span className="rounded-full border border-white/10 bg-black/25 px-3 py-1.5 text-xs text-white/50">
                                {song.premiumEnabled
                                  ? "HQ sales enabled"
                                  : "HQ sales not active"}
                              </span>
                            </div>

                            {/* REVIEW NOTE */}
                            <SongDates song={song} exact details />
                            {song.reviewNote && (
                              <div className="mt-4 rounded-[18px] border border-amber-300/15 bg-amber-300/[0.06] p-3 text-sm leading-6 text-amber-100/80">
                                <span className="font-semibold text-amber-200">
                                  Review:
                                </span>{" "}
                                {
                                  song.reviewNote
                                }
                              </div>
                            )}

                            {/* PERMISSIONS */}
                            <div className="mt-5 grid gap-3 md:grid-cols-2">
                              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-[18px] border border-white/10 bg-black/25 p-4">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.05]">
                                    <Megaphone
                                      size={
                                        16
                                      }
                                      className="text-white/55"
                                    />
                                  </div>

                                  <div>
                                    <div className="text-sm font-medium text-white">
                                      Allow
                                      ads
                                    </div>

                                    <div className="mt-0.5 text-xs text-white/35">
                                      Enable
                                      ad
                                      monetization
                                    </div>
                                  </div>
                                </div>

                                <input
                                  type="checkbox"
                                  checked={
                                    song.monetizationEnabled ===
                                    true
                                  }
                                  disabled={
                                    busy
                                  }
                                  onChange={(
                                    event
                                  ) =>
                                    void preferences(
                                      song,
                                      event
                                        .target
                                        .checked,
                                      song.allowDownloads ===
                                        true
                                    )
                                  }
                                  className="h-5 w-5 accent-emerald-300"
                                />
                              </label>

                              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-[18px] border border-white/10 bg-black/25 p-4">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.05]">
                                    <Download
                                      size={
                                        16
                                      }
                                      className="text-white/55"
                                    />
                                  </div>

                                  <div>
                                    <div className="text-sm font-medium text-white">
                                      Free
                                      MP3
                                      downloads
                                    </div>

                                    <div className="mt-0.5 text-xs text-white/35">
                                      Allow
                                      listener
                                      downloads
                                    </div>
                                  </div>
                                </div>

                                <input
                                  type="checkbox"
                                  checked={
                                    song.allowDownloads ===
                                    true
                                  }
                                  disabled={
                                    busy
                                  }
                                  onChange={(
                                    event
                                  ) =>
                                    void preferences(
                                      song,
                                      song.monetizationEnabled ===
                                        true,
                                      event
                                        .target
                                        .checked
                                    )
                                  }
                                  className="h-5 w-5 accent-emerald-300"
                                />
                              </label>
                            </div>

                            {busy && (
                              <div className="mt-3 flex items-center gap-2 text-xs text-white/40">
                                <Loader2
                                  size={13}
                                  className="animate-spin"
                                />
                                Updating
                                release
                                settings...
                              </div>
                            )}
                          </div>

                          {/* SHARE */}
                          <button
                            type="button"
                            title="Share release"
                            aria-label={`Share ${song.title}`}
                            disabled={
                              !publishable(
                                song
                              )
                            }
                            onClick={() =>
                              void shareMusic(
                                song
                              )
                                .then(
                                  setNotice
                                )
                                .catch(
                                  () =>
                                    setNotice(
                                      "Couldn't share this release."
                                    )
                                )
                            }
                            className="flex h-11 w-11 shrink-0 items-center justify-center self-start rounded-full border border-white/10 bg-white/[0.04] text-white/65 transition hover:border-emerald-300/30 hover:bg-emerald-300/10 hover:text-emerald-200 disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <Share2
                              size={17}
                            />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </SiteShell>
  );
}
