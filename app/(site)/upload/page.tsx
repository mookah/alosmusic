"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "@/lib/firebase-client";
import { uploadSongToFirebase } from "@/lib/uploadSong";
import { GOSPEL_GENRES } from "@/lib/content-policy";
import SiteShell from "@/components/Site/SiteShell";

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
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [rightsConfirmed, setRightsConfirmed] = useState(false),
    [gospelConfirmed, setGospelConfirmed] = useState(false);
  const [lyrics, setLyrics] = useState(""),
    [licenseNotes, setLicenseNotes] = useState("");
  const [masterFile, setMasterFile] = useState<File | null>(null),
    [price, setPrice] = useState("10");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsub();
  }, []);

  const checklist = useMemo(
    () => [
      { label: "Signed in", done: !!user },
      { label: "Song title", done: !!title.trim() },
      { label: "Artist name", done: !!artist.trim() },
      { label: "Audio file", done: !!audioFile },
      { label: "Rights owner", done: !!rightsOwner.trim() },
    ],
    [audioFile, artist, rightsOwner, title, user],
  );

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!user) {
      setMessage("Please sign in first.");
      return;
    }

    if (!title.trim() || !artist.trim()) {
      setMessage("Song title and artist name are required.");
      return;
    }

    if (!audioFile) {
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

      setMessage(
        "Release uploaded. It is now pending review before publishing.",
      );
      setTitle("");
      setArtist("");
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

      const audioInput = document.getElementById(
        "audioFile",
      ) as HTMLInputElement | null;
      const coverInput = document.getElementById(
        "coverFile",
      ) as HTMLInputElement | null;

      if (audioInput) audioInput.value = "";
      if (coverInput) coverInput.value = "";
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SiteShell title="Upload" showTitle={false}>
      <div className="music-browser upload-workspace mx-auto w-full max-w-6xl space-y-6">
        <header className="browse-heading">
          <div><span className="music-eyebrow">ALOSMUSIC / CREATOR STUDIO</span><h1>Upload a release</h1><p>Song details, artwork, and ownership.</p></div>
          <Link href="/dashboard" className="collection-back">View dashboard</Link>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
          <form
            onSubmit={handleUpload}
            className="release-form space-y-5"
          >
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-2">
                <span className="text-sm font-medium text-white/75">
                  Song title
                </span>
                <input
                  type="text"
                  placeholder="Example: Holy Forever"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-md border border-white/10 bg-black/45 px-4 py-3 text-white outline-none transition placeholder:text-white/30 focus:border-[#cba3bd]"
                />
              </label>

              <label className="space-y-2">
                <span className="text-sm font-medium text-white/75">
                  Artist name
                </span>
                <input
                  type="text"
                  placeholder="Stage name"
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  className="w-full rounded-md border border-white/10 bg-black/45 px-4 py-3 text-white outline-none transition placeholder:text-white/30 focus:border-[#cba3bd]"
                />
              </label>

              <label className="space-y-2">
                <span className="text-sm font-medium text-white/75">Genre</span>
                <select
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full rounded-md border border-white/10 bg-black/45 px-4 py-3 text-white outline-none transition focus:border-[#cba3bd]"
                >
                  {GOSPEL_GENRES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2">
                <span className="text-sm font-medium text-white/75">
                  Country
                </span>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full rounded-md border border-white/10 bg-black/45 px-4 py-3 text-white outline-none transition focus:border-[#cba3bd]"
                >
                  <option value="Zambia">Zambia</option>
                  <option value="Nigeria">Nigeria</option>
                  <option value="Zimbabwe">Zimbabwe</option>
                  <option value="Ghana">Ghana</option>
                  <option value="South Africa">South Africa</option>
                  <option value="Kenya">Kenya</option>
                  <option value="Tanzania">Tanzania</option>
                </select>
              </label>

              <label className="space-y-2">
                <span className="text-sm font-medium text-white/75">
                  Release type
                </span>
                <select
                  value={releaseType}
                  onChange={(e) => setReleaseType(e.target.value)}
                  className="w-full rounded-md border border-white/10 bg-black/45 px-4 py-3 text-white outline-none transition focus:border-[#cba3bd]"
                >
                  <option value="Single">Single</option>
                  <option value="EP">EP</option>
                  <option value="Album">Album</option>
                  <option value="Live Session">Live Session</option>
                </select>
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium text-white/75">Original release date (optional)</span>
                <input type="date" value={releaseDate} onChange={(e) => setReleaseDate(e.target.value)}
                  className="w-full rounded-md border border-white/10 bg-black/45 px-4 py-3 text-white outline-none transition focus:border-[#cba3bd]" />
              </label>

              <label className="space-y-2">
                <span className="text-sm font-medium text-white/75">Mood</span>
                <input
                  type="text"
                  placeholder="Worship, praise, prayer, celebration"
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  className="w-full rounded-md border border-white/10 bg-black/45 px-4 py-3 text-white outline-none transition placeholder:text-white/30 focus:border-[#cba3bd]"
                />
              </label>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="rounded-md border border-white/10 bg-black/30 p-4">
                <span className="text-sm font-medium text-white/75">
                  Audio file
                </span>
                <input
                  id="audioFile"
                  type="file"
                  accept=".mp3,audio/mpeg"
                  onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
                  className="mt-3 block w-full text-sm text-white file:mr-4 file:rounded-md file:border-0 file:bg-white/10 file:px-4 file:py-2 file:text-white"
                />
              </label>

              <label className="rounded-md border border-white/10 bg-black/30 p-4">
                <span className="text-sm font-medium text-white/75">
                  Cover art
                </span>
                <input
                  id="coverFile"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                  className="mt-3 block w-full text-sm text-white file:mr-4 file:rounded-md file:border-0 file:bg-white/10 file:px-4 file:py-2 file:text-white"
                />
              </label>
            </div>

            <div className="release-form-section">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Monetization
                  </h2>
                  <p className="mt-1 text-sm text-white/55">
                    Store payout and ownership details for stream revenue
                    review.
                  </p>
                </div>
                <label className="flex cursor-pointer items-center gap-3 text-sm text-white/75">
                  <input
                    type="checkbox"
                    checked={monetizationEnabled}
                    onChange={(e) => setMonetizationEnabled(e.target.checked)}
                    className="h-5 w-5 accent-[#cba3bd]"
                  />
                  Enable
                </label>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <input
                  type="text"
                  placeholder="Rights owner"
                  value={rightsOwner}
                  onChange={(e) => setRightsOwner(e.target.value)}
                  className="w-full rounded-md border border-white/10 bg-black/45 px-4 py-3 text-white outline-none transition placeholder:text-white/30 focus:border-[#cba3bd]"
                />

                <input
                  type="text"
                  placeholder="Payout phone, email, or account note"
                  value={payoutAccount}
                  onChange={(e) => setPayoutAccount(e.target.value)}
                  className="w-full rounded-md border border-white/10 bg-black/45 px-4 py-3 text-white outline-none transition placeholder:text-white/30 focus:border-[#cba3bd]"
                />
              </div>

              <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm text-white/70">
                <input
                  type="checkbox"
                  checked={allowDownloads}
                  onChange={(e) => setAllowDownloads(e.target.checked)}
                  className="h-5 w-5 accent-[#cba3bd]"
                />
                Allow listeners to download this song
              </label>
            </div>

            <section className="monetization-status">
              <h2>Gospel, copyright & quality review</h2>
              <label className="mt-4 block text-sm text-white/70">
                Lyrics / gospel message
                <textarea
                  aria-label="Lyrics or gospel message"
                  required
                  value={lyrics}
                  onChange={(event) => setLyrics(event.target.value)}
                  className="mt-2 w-full rounded-md border border-white/15 bg-black/40 p-3"
                  rows={4}
                />
              </label>
              <label className="mt-4 block text-sm text-white/70">
                Licensing / instrumental notes
                <textarea
                  aria-label="Licensing notes"
                  value={licenseNotes}
                  onChange={(event) => setLicenseNotes(event.target.value)}
                  className="mt-2 w-full rounded-md border border-white/15 bg-black/40 p-3"
                  rows={2}
                />
              </label>
              <div className="review-checks">
                <label>
                  <input
                    type="checkbox"
                    required
                    checked={gospelConfirmed}
                    onChange={(event) =>
                      setGospelConfirmed(event.target.checked)
                    }
                  />
                  This release is gospel / Christian worship, with no secular
                  content.
                </label>
                <label>
                  <input
                    type="checkbox"
                    required
                    checked={rightsConfirmed}
                    onChange={(event) =>
                      setRightsConfirmed(event.target.checked)
                    }
                  />
                  I own or have permission for the recording, composition,
                  artwork, and distribution.
                </label>
              </div>
              <p>
                Every release stays private until a reviewer checks the gospel
                message, ownership evidence, and audio quality.
              </p>
            </section>
            <section className="monetization-status">
              <h2>High-quality sales</h2>
              <label className="mt-4 block text-sm text-white/70">
                Optional lossless master
                <input
                  aria-label="Lossless master"
                  type="file"
                  accept=".wav,.flac"
                  onChange={(event) =>
                    setMasterFile(event.target.files?.[0] || null)
                  }
                  className="mt-3 block w-full text-sm"
                />
              </label>
              <label className="mt-4 block text-sm text-white/70">
                Price (ZMW)
                <input
                  aria-label="Master price in ZMW"
                  type="number"
                  min="1"
                  max="10000"
                  step=".01"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                  className="ml-3 w-24 rounded-md border border-white/15 bg-black/40 p-2"
                />
              </label>
              <p>
                WAV or FLAC, 16-bit / 44.1 kHz or higher. A higher-quality file
                is reviewed separately before it can be sold.
              </p>
            </section>
            <section className="monetization-status">
              <h2>Artist upload subscription</h2>
              <p>Coming soon. Uploads remain free during this launch.</p>
            </section>
            {loading && (
              <div className="rounded-md border border-white/10 bg-black/35 p-4">
                <div className="mb-2 flex items-center justify-between text-sm text-white/70">
                  <span>Uploading release</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#cba3bd] transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {message && (
              <div className="rounded-md border border-white/10 bg-black/35 p-4 text-sm text-white/80">
                {message}
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="submit"
                disabled={loading || !user}
                className="music-primary"
              >
                {loading ? "Uploading..." : "Submit release"}
              </button>

              <Link
                href="/dashboard"
                className="rounded-md border border-white/10 bg-white/5 px-6 py-3 text-center text-sm font-semibold text-white transition hover:bg-white/10"
              >
                View dashboard
              </Link>
            </div>
          </form>

          <aside className="space-y-4">
            <div className="release-checklist">
              <h2 className="text-lg font-bold text-white">
                Release checklist
              </h2>
              <div className="mt-4 space-y-3">
                {checklist.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-sm text-white/70">{item.label}</span>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        item.done
                          ? "bg-emerald-400/15 text-emerald-200"
                          : "bg-white/10 text-white/45"
                      }`}
                    >
                      {item.done ? "Ready" : "Needed"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="release-form-section">
              <h2 className="text-lg font-bold text-white">
                Artist quality tips
              </h2>
              <div className="mt-4 space-y-3 text-sm leading-6 text-white/60">
                <p>
                  Use a square cover image, clear artist name, and accurate
                  rights owner.
                </p>
                <p>
                  Keep downloads off if you only want streaming revenue counted.
                </p>
                <p>
                  After review, share the song link from the player menu or
                  dashboard.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </SiteShell>
  );
}
