"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  CheckCircle2,
  Disc3,
  FileAudio,
  ImagePlus,
  Music2,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Wallet,
} from "lucide-react";
import { auth } from "@/lib/firebase-client";
import { uploadSongToFirebase } from "@/lib/uploadSong";
import { GOSPEL_GENRES } from "@/lib/content-policy";
import SiteShell from "@/components/Site/SiteShell";

const RELEASE_TYPES = ["Single", "EP", "Album", "Live Session"];
const COUNTRIES = [
  "Zambia",
  "Nigeria",
  "Kenya",
  "Ghana",
  "South Africa",
  "Zimbabwe",
  "Tanzania",
  "Uganda",
];

export default function UploadPage() {
  const [user, setUser] = useState<User | null>(null);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [genre, setGenre] = useState("Gospel");
  const [country, setCountry] = useState("Zambia");
  const [releaseType, setReleaseType] = useState("Single");
  const [releaseDate, setReleaseDate] = useState("");
  const [mood, setMood] = useState("Worship");
  const [rightsOwner, setRightsOwner] = useState("");
  const [payoutAccount, setPayoutAccount] = useState("");
  const [monetizationEnabled, setMonetizationEnabled] = useState(true);
  const [allowDownloads, setAllowDownloads] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [gospelConfirmed, setGospelConfirmed] = useState(false);
  const [lyrics, setLyrics] = useState("");
  const [licenseNotes, setLicenseNotes] = useState("");
  const [masterFile, setMasterFile] = useState<File | null>(null);
  const [price, setPrice] = useState("10");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser?.displayName && !artist) {
        setArtist(currentUser.displayName);
      }
    });
    return () => unsub();
  }, [artist]);

  useEffect(() => {
    if (!coverFile) {
      setCoverPreview("");
      return;
    }
    const url = URL.createObjectURL(coverFile);
    setCoverPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  const checklist = useMemo(
    () => [
      { label: "Signed in to Studio", done: !!user },
      { label: "Track title & artist", done: !!title.trim() && !!artist.trim() },
      { label: "Streaming MP3 attached", done: !!audioFile },
      { label: "Lyrics or gospel message", done: !!lyrics.trim() || !!licenseNotes.trim() },
      { label: "Rights & gospel pledge", done: !!rightsOwner.trim() && rightsConfirmed && gospelConfirmed },
    ],
    [audioFile, artist, gospelConfirmed, licenseNotes, lyrics, rightsConfirmed, rightsOwner, title, user],
  );

  const readiness = Math.round(
    (checklist.filter((item) => item.done).length / checklist.length) * 100,
  );

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setIsError(false);

    if (!user) {
      setIsError(true);
      setMessage("Please sign in first to submit your release.");
      return;
    }

    if (!title.trim() || !artist.trim()) {
      setIsError(true);
      setMessage("Song title and artist name are required.");
      return;
    }

    if (!audioFile) {
      setIsError(true);
      setMessage("Please choose an MP3 file.");
      return;
    }

    try {
      setLoading(true);
      setProgress(0);

      await uploadSongToFirebase({
        title,
        artist,
        genre,
        country,
        releaseType,
        releaseDate,
        mood,
        rightsOwner,
        rightsConfirmed,
        gospelConfirmed,
        lyrics,
        licenseNotes,
        masterFile: masterFile || undefined,
        priceMinor: Math.round(Number(price) * 100),
        payoutAccount,
        monetizationEnabled,
        allowDownloads,
        audioFile,
        coverFile: coverFile || undefined,
        uid: user.uid,
        onProgress: setProgress,
      });

      setIsError(false);
      setMessage(
        "Release submitted! It is now in our Gospel, Audio & Copyright review queue.",
      );
      setTitle("");
      setGenre("Gospel");
      setCountry("Zambia");
      setReleaseType("Single");
      setReleaseDate("");
      setMood("Worship");
      setRightsOwner("");
      setPayoutAccount("");
      setMonetizationEnabled(true);
      setAllowDownloads(false);
      setAudioFile(null);
      setCoverFile(null);
      setMasterFile(null);
      setLyrics("");
      setLicenseNotes("");
      setRightsConfirmed(false);
      setGospelConfirmed(false);
      setProgress(0);

      const audioInput = document.getElementById("audioFile") as HTMLInputElement | null;
      const coverInput = document.getElementById("coverFile") as HTMLInputElement | null;
      const masterInput = document.getElementById("masterFile") as HTMLInputElement | null;
      if (audioInput) audioInput.value = "";
      if (coverInput) coverInput.value = "";
      if (masterInput) masterInput.value = "";
    } catch (error: unknown) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SiteShell title="Upload Release" showTitle={false}>
      <div className="upload-workspace mx-auto w-full max-w-6xl space-y-7 pb-20">
        {/* MUSICAL STUDIO HERO */}
        <section className="relative overflow-hidden rounded-[30px] border border-white/10 bg-gradient-to-br from-[#3e1a36] via-[#1c101b] to-[#110b11] p-6 md:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-[#60e1c1]/15 blur-[100px]" />
          <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#60e1c1]/25 bg-[#60e1c1]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#60e1c1]">
                <Disc3 size={14} className="animate-spin [animation-duration:8s]" />
                ALOSMusic Release Studio
              </div>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white md:text-4xl">
                Drop your next gospel release
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-white/65">
                Upload free during launch, reach listeners across Africa, and earn
                80% on verified lossless master sales.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/monetize"
                className="inline-flex items-center gap-2 rounded-full border border-[#60e1c1]/30 bg-[#60e1c1]/10 px-4 py-2.5 text-xs font-bold text-[#60e1c1] transition hover:bg-[#60e1c1]/20"
              >
                <Sparkles size={14} />
                Monetize Guide
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"
              >
                Artist Studio
              </Link>
            </div>
          </div>
        </section>

        {!user && (
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-amber-300/25 bg-amber-300/10 p-5 sm:flex-row sm:items-center">
            <div className="text-sm text-amber-100">
              Sign in to publish music and track your verified plays &amp; earnings.
            </div>
            <Link
              href="/auth"
              className="shrink-0 rounded-full bg-[#60e1c1] px-5 py-2 text-xs font-bold text-[#081b15]"
            >
              Sign in now
            </Link>
          </div>
        )}

        <div className="grid gap-7 lg:grid-cols-[1.3fr_0.7fr]">
          <form onSubmit={handleUpload} className="space-y-6">
            {/* STEP 1: TRACK IDENTITY */}
            <section className="rounded-[26px] border border-white/10 bg-white/[0.03] p-6">
              <div className="mb-5 flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#60e1c1]/15 text-xs font-extrabold text-[#60e1c1]">
                  01
                </span>
                <div>
                  <h2 className="text-lg font-bold text-white">Track Identity</h2>
                  <p className="text-xs text-white/50">
                    How your release appears on Home, Charts, and Google Search.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
                    Song Title *
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Holy Forever"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/45 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-[#60e1c1]"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
                    Artist / Choir Name *
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="Stage or ministry name"
                    value={artist}
                    onChange={(e) => setArtist(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/45 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-[#60e1c1]"
                  />
                </label>
              </div>

              <div className="mt-5">
                <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
                  Genre
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {GOSPEL_GENRES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setGenre(item)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        genre === item
                          ? "bg-[#60e1c1] text-[#081b15] shadow-[0_0_16px_rgba(96,225,193,0.3)]"
                          : "border border-white/15 bg-white/5 text-white/75 hover:bg-white/10"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
                  Release Format
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {RELEASE_TYPES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setReleaseType(item)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        releaseType === item
                          ? "border border-[#60e1c1]/50 bg-[#60e1c1]/15 text-[#60e1c1]"
                          : "border border-white/10 bg-black/30 text-white/65 hover:text-white"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
                    Country
                  </span>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/45 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#60e1c1]"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
                    Mood / Vibe
                  </span>
                  <input
                    type="text"
                    placeholder="Worship, Praise, Prayer"
                    value={mood}
                    onChange={(e) => setMood(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/45 px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-white/30 focus:border-[#60e1c1]"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
                    Release Date
                  </span>
                  <input
                    type="date"
                    value={releaseDate}
                    onChange={(e) => setReleaseDate(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/45 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#60e1c1]"
                  />
                </label>
              </div>
            </section>

            {/* STEP 2: STUDIO AUDIO & ARTWORK */}
            <section className="rounded-[26px] border border-white/10 bg-white/[0.03] p-6">
              <div className="mb-5 flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#60e1c1]/15 text-xs font-extrabold text-[#60e1c1]">
                  02
                </span>
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Audio &amp; Cover Artwork
                  </h2>
                  <p className="text-xs text-white/50">
                    Streaming MP3 (128+ kbps) &amp; square cover art (600×600+ px).
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-black/35 p-6 text-center transition hover:border-[#60e1c1]/60 hover:bg-[#60e1c1]/5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#60e1c1]/15 text-[#60e1c1]">
                    <FileAudio size={24} />
                  </div>
                  <span className="mt-3 text-sm font-bold text-white">
                    {audioFile ? audioFile.name : "Choose Streaming MP3"}
                  </span>
                  <span className="mt-1 text-xs text-white/50">
                    {audioFile
                      ? `${(audioFile.size / (1024 * 1024)).toFixed(1)} MB ready`
                      : "MP3 • 128 kbps+ • 44.1 kHz • Max 100 MB"}
                  </span>
                  <input
                    id="audioFile"
                    type="file"
                    accept=".mp3,audio/mpeg"
                    onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
                    className="sr-only"
                  />
                </label>

                <label className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-black/35 p-6 text-center transition hover:border-[#60e1c1]/60 hover:bg-[#60e1c1]/5">
                  {coverPreview ? (
                    <img
                      src={coverPreview}
                      alt="Selected artwork preview"
                      className="h-16 w-16 rounded-xl object-cover shadow-lg"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-400/15 text-purple-200">
                      <ImagePlus size={24} />
                    </div>
                  )}
                  <span className="mt-3 text-sm font-bold text-white">
                    {coverFile ? coverFile.name : "Choose Cover Artwork"}
                  </span>
                  <span className="mt-1 text-xs text-white/50">
                    Square JPG/PNG • 600×600+ px • Max 10 MB
                  </span>
                  <input
                    id="coverFile"
                    type="file"
                    accept="image/*"
                    onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                    className="sr-only"
                  />
                </label>
              </div>
            </section>

            {/* STEP 3: MONETIZATION & LOSSLESS MASTER */}
            <section className="rounded-[26px] border border-white/10 bg-white/[0.03] p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#60e1c1]/15 text-xs font-extrabold text-[#60e1c1]">
                    03
                  </span>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      Monetization &amp; HQ Master
                    </h2>
                    <p className="text-xs text-white/50">
                      Earn 80% on verified sales &amp; sponsor settlements.
                    </p>
                  </div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#60e1c1]/30 bg-[#60e1c1]/10 px-3.5 py-1.5 text-xs font-semibold text-[#60e1c1]">
                  <input
                    type="checkbox"
                    checked={monetizationEnabled}
                    onChange={(e) => setMonetizationEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#60e1c1]"
                  />
                  Monetize Release
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
                    Rights Owner *
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="Legal name, artist, or label"
                    value={rightsOwner}
                    onChange={(e) => setRightsOwner(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/45 px-4 py-3 text-sm text-white outline-none placeholder:text-white/30 focus:border-[#60e1c1]"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
                    Mobile Money / Payout Account
                  </span>
                  <input
                    type="text"
                    placeholder="e.g., Airtel/MTN MoMo number or email"
                    value={payoutAccount}
                    onChange={(e) => setPayoutAccount(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/45 px-4 py-3 text-sm text-white outline-none placeholder:text-white/30 focus:border-[#60e1c1]"
                  />
                </label>
              </div>

              <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Wallet size={15} className="text-[#60e1c1]" />
                      Optional Lossless Master (WAV / FLAC)
                    </div>
                    <p className="mt-0.5 text-xs text-white/50">
                      Attach a 16-bit / 44.1 kHz studio master to sell HQ downloads.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-white/65">
                      Price (ZMW)
                    </span>
                    <input
                      aria-label="Master price in ZMW"
                      type="number"
                      min="1"
                      max="10000"
                      step=".01"
                      value={price}
                      onChange={(event) => setPrice(event.target.value)}
                      className="w-24 rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-sm font-bold text-[#60e1c1] outline-none focus:border-[#60e1c1]"
                    />
                  </div>
                </div>
                <input
                  id="masterFile"
                  aria-label="Lossless master"
                  type="file"
                  accept=".wav,.flac"
                  onChange={(event) =>
                    setMasterFile(event.target.files?.[0] || null)
                  }
                  className="mt-3 block w-full text-xs text-white/75 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-white"
                />
              </div>

              <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm text-white/75">
                <input
                  type="checkbox"
                  checked={allowDownloads}
                  onChange={(e) => setAllowDownloads(e.target.checked)}
                  className="h-4 w-4 accent-[#60e1c1]"
                />
                Allow listeners to download the streaming MP3 for free
              </label>
            </section>

            {/* STEP 4: LYRICS & RIGHTS */}
            <section className="rounded-[26px] border border-white/10 bg-white/[0.03] p-6">
              <div className="mb-5 flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#60e1c1]/15 text-xs font-extrabold text-[#60e1c1]">
                  04
                </span>
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Lyrics, Gospel &amp; Rights Pledge
                  </h2>
                  <p className="text-xs text-white/50">
                    Lyrics also help listeners find your song on Google Search.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
                    Lyrics / Gospel Message *
                  </span>
                  <textarea
                    aria-label="Lyrics or gospel message"
                    required
                    placeholder="Paste your song lyrics or describe the worship message..."
                    value={lyrics}
                    onChange={(event) => setLyrics(event.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/45 p-3.5 text-sm text-white outline-none placeholder:text-white/30 focus:border-[#60e1c1]"
                    rows={4}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
                    Producer / Beat Licensing Notes (Optional)
                  </span>
                  <textarea
                    aria-label="Licensing notes"
                    placeholder="Producer credit, choir permission, or instrumental license reference..."
                    value={licenseNotes}
                    onChange={(event) => setLicenseNotes(event.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/45 p-3.5 text-sm text-white outline-none placeholder:text-white/30 focus:border-[#60e1c1]"
                    rows={2}
                  />
                </label>

                <div className="space-y-3 rounded-2xl border border-white/10 bg-black/30 p-4 text-xs leading-5 text-white/80">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      required
                      checked={gospelConfirmed}
                      onChange={(event) =>
                        setGospelConfirmed(event.target.checked)
                      }
                      className="mt-0.5 h-4 w-4 accent-[#60e1c1]"
                    />
                    <span>
                      This release is uplifting gospel / Christian worship with no
                      secular content.
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      required
                      checked={rightsConfirmed}
                      onChange={(event) =>
                        setRightsConfirmed(event.target.checked)
                      }
                      className="mt-0.5 h-4 w-4 accent-[#60e1c1]"
                    />
                    <span>
                      I own or hold full distribution rights for this audio
                      recording, composition, and cover artwork.
                    </span>
                  </label>
                </div>
              </div>
            </section>

            {loading && (
              <div className="rounded-2xl border border-[#60e1c1]/25 bg-[#60e1c1]/10 p-4">
                <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#60e1c1]">
                  <span>Uploading to ALOSMusic Studio...</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-black/40">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#60e1c1] to-sky-400 transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {message && (
              <div
                role={isError ? "alert" : "status"}
                className={`rounded-2xl border p-4 text-sm ${
                  isError
                    ? "border-red-400/30 bg-red-400/10 text-red-200"
                    : "border-emerald-300/30 bg-emerald-300/10 text-emerald-100"
                }`}
              >
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !user}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#60e1c1] px-6 py-4 text-sm font-extrabold text-[#081b15] shadow-[0_12px_36px_rgba(96,225,193,0.25)] transition hover:bg-[#80f0d5] disabled:opacity-45 sm:w-auto"
            >
              <UploadCloud size={18} />
              {loading ? `Uploading (${progress}%)...` : "Submit Release for Review"}
            </button>
          </form>

          {/* RIGHT COLUMN: LIVE RELEASE CARD PREVIEW + READINESS */}
          <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
            <div className="overflow-hidden rounded-[28px] border border-white/15 bg-gradient-to-b from-[#2b1529] to-[#140d14] p-5 shadow-2xl">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-[#60e1c1]">
                <span>Live Release Preview</span>
                <span>{releaseType}</span>
              </div>

              <div className="relative mt-4 aspect-square overflow-hidden rounded-2xl border border-white/10 bg-[#1f121e]">
                <img
                  src={coverPreview || "/default-cover.jpg"}
                  alt="Live release artwork preview"
                  className="h-full w-full object-cover"
                />
                <div className="absolute bottom-3 left-3 rounded-full bg-black/70 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur">
                  {genre} &bull; {country}
                </div>
                {masterFile && (
                  <div className="absolute right-3 top-3 rounded-full bg-[#60e1c1] px-2.5 py-1 text-[10px] font-extrabold text-[#081b15]">
                    HQ • ZMW {price}
                  </div>
                )}
              </div>

              <div className="mt-4">
                <h3 className="truncate text-lg font-extrabold text-white">
                  {title.trim() || "Your Song Title"}
                </h3>
                <p className="mt-0.5 truncate text-sm text-white/60">
                  {artist.trim() || "Artist Name"}
                </p>
                <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-white/50">
                  <span className="inline-flex items-center gap-1.5">
                    <Music2 size={13} className="text-[#60e1c1]" />
                    {mood || "Worship"}
                  </span>
                  <span>{monetizationEnabled ? "Monetization On" : "Free Only"}</span>
                </div>
              </div>
            </div>

            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">
                  Release Readiness
                </h2>
                <span className="text-xs font-extrabold text-[#60e1c1]">
                  {readiness}%
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-[#60e1c1] transition-all"
                  style={{ width: `${readiness}%` }}
                />
              </div>
              <div className="mt-4 space-y-2.5">
                {checklist.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className={item.done ? "text-white" : "text-white/55"}>
                      {item.label}
                    </span>
                    <CheckCircle2
                      size={15}
                      className={item.done ? "text-[#60e1c1]" : "text-white/20"}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-start gap-2 rounded-xl bg-black/30 p-3 text-[11px] leading-5 text-white/55">
                <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[#60e1c1]" />
                <span>
                  Need help preparing your MP3, WAV master, or artwork? Tap{" "}
                  <strong className="text-white">ALOS AI</strong> in the bottom
                  corner anytime!
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </SiteShell>
  );
}
