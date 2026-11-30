"use client";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase-client";
import SiteShell from "@/components/Site/SiteShell";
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
  };
};
export default function ModerationPage() {
  const [songs, setSongs] = useState<Release[]>([]),
    [message, setMessage] = useState("Sign in with a moderator account."),
    [reload, setReload] = useState(0);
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
    <SiteShell title="Gospel & rights review">
      <p role="status" className="text-sm text-white/60">
        {message}
      </p>
      {songs.map((song) => (
        <Review
          key={song.id}
          song={song}
          completed={() => setReload((value) => value + 1)}
        />
      ))}
    </SiteShell>
  );
}
function Review({ song, completed }: { song: Release; completed: () => void }) {
  const [gospel, setGospel] = useState(false),
    [rights, setRights] = useState(false),
    [quality, setQuality] = useState(false),
    [note, setNote] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(decision: string) {
    if (!auth.currentUser) return;
    setBusy(true);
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
    <section className="review-panel">
      <h2>{song.title}</h2>
      <p className="mt-2 text-sm text-white/60">{song.artist}</p>
      {song.reports?.map((report, index) => (
        <p key={index} className="review-error">
          Report ({report.reason}): {report.description}
        </p>
      ))}
      <audio controls src={song.audioURL} />
      <p className="whitespace-pre-wrap text-sm text-white/70">
        {song.review.lyrics || "No lyrics supplied"}
      </p>
      <p className="mt-3 text-sm text-white/60">
        {song.review.licenseNotes || "No licensing notes supplied"}
      </p>
      <div className="review-checks">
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
        className="w-full rounded-md border border-white/15 bg-black/40 p-3 text-sm"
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
          className="music-primary"
          disabled={busy}
          onClick={() => void submit("hold")}
        >
          Request corrections
        </button>
        <button
          className="music-primary"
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
