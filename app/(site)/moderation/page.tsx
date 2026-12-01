"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { auth } from "@/lib/firebase-client";
import SiteShell from "@/components/Site/SiteShell";

type ScanResult = {
  verdict: "clear" | "review" | "blocked";
  confidence: number;
  provider: string;
  summary: string;
  internalMatches?: {
    songId: string;
    title: string;
    artist: string;
    reason: string;
    similarity: number;
  }[];
  externalMatch?: {
    provider: string;
    title: string;
    artist: string;
    label?: string;
    isrc?: string;
    score: number;
  } | null;
};

type Release = {
  id: string;
  title: string;
  artist: string;
  audioURL?: string;
  reports?: { reason: string; description: string }[];
  review: {
    lyrics?: string;
    licenseNotes?: string;
    rightsConfirmed?: boolean;
    masterQuality?: { label?: string };
    copyrightScan?: ScanResult;
  };
};

export default function ModerationPage() {
  const [songs, setSongs] = useState<Release[]>([]);
  const [message, setMessage] = useState("Sign in with a moderator account.");
  const [reload, setReload] = useState(0);

  useEffect(
    () =>
      onAuthStateChanged(auth, async (user) => {
        setSongs([]);
        if (!user) {
          setMessage("Sign in with a moderator account.");
          return;
        }
        try {
          const response = await fetch("/api/moderation", {
            headers: { Authorization: `Bearer ${await user.getIdToken()}` },
          });
          const data = await response.json();
          setSongs(data.songs || []);
          setMessage(
            response.ok
              ? `${data.songs.length} releases awaiting review`
              : data.error,
          );
        } catch {
          setMessage("Review queue couldn't load. Try again later.");
        }
      }),
    [reload],
  );

  return (
    <SiteShell title="Gospel & Copyright Review">
      <p role="status" className="mb-4 text-sm text-white/60">
        {message}
      </p>
      <div className="space-y-6">
        {songs.map((song) => (
          <Review
            key={song.id}
            song={song}
            completed={() => setReload((value) => value + 1)}
          />
        ))}
      </div>
    </SiteShell>
  );
}

function Review({ song, completed }: { song: Release; completed: () => void }) {
  const [gospel, setGospel] = useState(false);
  const [rights, setRights] = useState(false);
  const [quality, setQuality] = useState(false);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scan, setScan] = useState<ScanResult | null>(
    song.review?.copyrightScan || null,
  );

  async function runScan() {
    if (!auth.currentUser) return;
    setScanning(true);
    setMessage("");
    try {
      const response = await fetch("/api/copyright/scan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await auth.currentUser.getIdToken()}`,
        },
        body: JSON.stringify({ songId: song.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setScan(data.scan);
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Copyright scan failed.",
      );
    } finally {
      setScanning(false);
    }
  }

  async function submit(decision: string) {
    if (!auth.currentUser) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/moderation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await auth.currentUser.getIdToken()}`,
        },
        body: JSON.stringify({
          songId: song.id,
          decision,
          gospelReviewed: gospel,
          rightsReviewed: rights,
          qualityReviewed: quality,
          note,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      completed();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Review failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="review-panel rounded-3xl border border-white/10 bg-white/[0.03] p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">{song.title}</h2>
          <p className="mt-1 text-sm text-white/60">{song.artist}</p>
        </div>

        <button
          type="button"
          onClick={() => void runScan()}
          disabled={scanning}
          className="inline-flex items-center gap-2 rounded-full border border-[#60e1c1]/35 bg-[#60e1c1]/10 px-4 py-2 text-xs font-bold text-[#60e1c1] transition hover:bg-[#60e1c1]/20 disabled:opacity-50"
        >
          {scanning ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <ShieldCheck size={14} />
          )}
          {scanning ? "Scanning audio..." : "Run Copyright & Duplicate Scan"}
        </button>
      </div>

      {scan && (
        <div
          className={`mt-4 rounded-2xl border p-4 text-xs ${
            scan.verdict === "clear"
              ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-100"
              : scan.verdict === "blocked"
                ? "border-red-400/30 bg-red-400/10 text-red-100"
                : "border-amber-300/30 bg-amber-300/10 text-amber-100"
          }`}
        >
          <div className="flex items-center justify-between gap-2 font-bold uppercase tracking-wider">
            <span className="inline-flex items-center gap-1.5">
              {scan.verdict === "clear" ? (
                <CheckCircle2 size={14} />
              ) : (
                <AlertTriangle size={14} />
              )}
              Copyright Verdict: {scan.verdict}
            </span>
            <span>Engine: {scan.provider}</span>
          </div>
          <p className="mt-1.5 leading-5">{scan.summary}</p>
          {scan.externalMatch && (
            <p className="mt-1 text-[11px] opacity-85">
              External catalog: {scan.externalMatch.title} —{" "}
              {scan.externalMatch.artist}
              {scan.externalMatch.isrc
                ? ` • ISRC: ${scan.externalMatch.isrc}`
                : ""}
            </p>
          )}
          {scan.internalMatches && scan.internalMatches.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-[11px] opacity-90">
              {scan.internalMatches.map((m) => (
                <li key={m.songId}>
                  {m.title} by {m.artist} ({m.reason.replaceAll("_", " ")},{" "}
                  {m.similarity}%)
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {song.reports?.map((report, index) => (
        <p key={index} className="review-error mt-3">
          Report ({report.reason}): {report.description}
        </p>
      ))}

      <div className="mt-4">
        <audio controls src={song.audioURL} className="w-full" />
      </div>

      <p className="mt-4 whitespace-pre-wrap text-sm text-white/70">
        {song.review.lyrics || "No lyrics supplied"}
      </p>
      <p className="mt-2 text-xs text-white/55">
        {song.review.licenseNotes || "No licensing notes supplied"}
      </p>

      <div className="review-checks mt-4">
        <label>
          <input
            type="checkbox"
            checked={gospel}
            onChange={(event) => setGospel(event.target.checked)}
          />
          Gospel / Christian message verified by listening and lyric review
        </label>
        <label>
          <input
            type="checkbox"
            checked={rights}
            onChange={(event) => setRights(event.target.checked)}
          />
          Ownership or distribution licence verified
        </label>
        <label>
          <input
            type="checkbox"
            checked={quality}
            onChange={(event) => setQuality(event.target.checked)}
          />
          Recording and artwork quality checked
        </label>
      </div>

      <textarea
        aria-label={`Review note for ${song.title}`}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        className="mt-3 w-full rounded-xl border border-white/15 bg-black/40 p-3 text-sm text-white"
        placeholder="Review notes / required corrections"
      />

      <div className="mt-4 flex flex-wrap gap-3">
        <button
          className="music-primary"
          disabled={!gospel || !rights || !quality || busy}
          onClick={() => void submit("approve")}
        >
          Approve gospel release
        </button>
        <button
          className="rounded-full border border-amber-300/30 bg-amber-300/10 px-5 py-2.5 text-xs font-bold text-amber-100"
          disabled={busy}
          onClick={() => void submit("hold")}
        >
          Request corrections
        </button>
        <button
          className="rounded-full border border-red-400/30 bg-red-400/10 px-5 py-2.5 text-xs font-bold text-red-200"
          disabled={busy}
          onClick={() => void submit("reject")}
        >
          Reject release
        </button>
      </div>

      {message && (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {message}
        </p>
      )}
    </section>
  );
}
