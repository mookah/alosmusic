"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Disc3,
  MessageSquareHeart,
  Pause,
  Pencil,
  Play,
  Save,
  Sparkles,
  Trash2,
  UploadCloud,
  Wallet,
} from "lucide-react";
import { normalizeTrack, playMusic } from "@/lib/music-library";
import { playCount, publishable } from "@/lib/content-policy";
import SongMetrics from "@/components/SongMetrics";
import OptimizedCover from "@/components/OptimizedCover";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import SiteShell from "@/components/Site/SiteShell";
import { auth, db, storage } from "@/lib/firebase";
import {
  checkIsAdmin,
  deleteSong,
  updateSongDetails,
} from "@/lib/songActions";

type ArtistProfile = {
  displayName?: string;
  stageName?: string;
  bio?: string;
  photoURL?: string;
  coverURL?: string;
  ministry?: string;
  location?: string;
  email?: string;
};

type Song = {
  id: string;
  title: string;
  artist: string;
  genre: string;
  audioURL: string;
  coverURL: string;
  uid: string;
  plays?: number;
  streams?: number;
  approved?: boolean;
  status?: string;
  adRevenueEnabled?: boolean;
  premiumEnabled?: boolean;
};

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [ministry, setMinistry] = useState("");
  const [location, setLocation] = useState("");
  const [photoURL, setPhotoURL] = useState("/default-cover.jpg");
  const [coverURL, setCoverURL] = useState("/default-cover.jpg");

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [songs, setSongs] = useState<Song[]>([]);
  const [activeSongId, setActiveSongId] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);

  const [editingSongId, setEditingSongId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editArtist, setEditArtist] = useState("");
  const [editGenre, setEditGenre] = useState("");
  const [songActionLoading, setSongActionLoading] = useState<string | null>(null);

  useEffect(() => {
    let unsubscribeSongs: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);

      if (!currentUser) {
        setSongs([]);
        setIsAdmin(false);
        setLoading(false);
        return;
      }

      try {
        const token = await currentUser.getIdTokenResult().catch(() => null);
        const claimAdmin =
          token?.claims.admin === true || token?.claims.moderator === true;
        const dbAdmin = await checkIsAdmin(currentUser.uid).catch(() => false);
        setIsAdmin(claimAdmin || dbAdmin);

        const artistRef = doc(db, "artists", currentUser.uid);
        const artistSnap = await getDoc(artistRef).catch(() => null);

        if (artistSnap?.exists()) {
          const data = artistSnap.data() as ArtistProfile;
          setDisplayName(data.displayName || data.stageName || "");
          setBio(data.bio || "");
          setMinistry(data.ministry || "");
          setLocation(data.location || "");
          setPhotoURL(data.photoURL || "/default-cover.jpg");
          setCoverURL(data.coverURL || "/default-cover.jpg");
        } else {
          setDisplayName(currentUser.displayName || "");
          setBio("");
          setMinistry("");
          setLocation("");
          setPhotoURL(currentUser.photoURL || "/default-cover.jpg");
          setCoverURL("/default-cover.jpg");
        }

        const songsQ = query(
          collection(db, "songs"),
          where("uid", "==", currentUser.uid),
        );

        unsubscribeSongs = onSnapshot(
          songsQ,
          (songsSnap) => {
            const mySongs = songsSnap.docs.map((docSnap) => {
              const data = docSnap.data();
              const normalized = normalizeTrack({
                ...data,
                id: docSnap.id,
              } as Song);

              return {
                id: docSnap.id,
                title: normalized.title,
                artist: normalized.artist,
                genre: normalized.genre || "Gospel",
                audioURL: normalized.audioURL || "",
                coverURL: normalized.coverURL || "/default-cover.jpg",
                uid: data.uid || "",
                plays: Number(data.plays || 0),
                streams: Number(data.streams || 0),
                approved: data.approved ?? false,
                status: typeof data.status === "string" ? data.status : undefined,
                adRevenueEnabled: Boolean(data.adRevenueEnabled),
                premiumEnabled: Boolean(data.premiumEnabled),
              };
            }) as Song[];

            setSongs(mySongs);
          },
          (error) => {
            console.error("Songs listener failed:", error);
            setMessage("Failed to load songs.");
          },
        );
      } catch (error: unknown) {
        console.error("Failed to load profile:", error);
        setMessage(
          error instanceof Error ? error.message : "Failed to load profile.",
        );
      } finally {
        setLoading(false);
      }
    });

    return () => {
      unsubAuth();
      if (unsubscribeSongs) unsubscribeSongs();
    };
  }, []);

  useEffect(() => {
    const syncActive = () => {
      setActiveSongId(localStorage.getItem("alosmusic_active_song") || "");
    };
    const onPlayback = (event: Event) => {
      setIsPlaying(
        Boolean((event as CustomEvent<{ playing: boolean }>).detail?.playing),
      );
    };
    syncActive();
    window.addEventListener("alos:active-song-changed", syncActive);
    window.addEventListener("alos:playback-state", onPlayback);
    window.dispatchEvent(
      new CustomEvent("alos:player-control", { detail: { action: "status" } }),
    );
    return () => {
      window.removeEventListener("alos:active-song-changed", syncActive);
      window.removeEventListener("alos:playback-state", onPlayback);
    };
  }, []);

  const totalPlays = useMemo(
    () => songs.reduce((sum, s) => sum + playCount(s), 0),
    [songs],
  );
  const liveCount = useMemo(
    () => songs.filter((s) => publishable(s)).length,
    [songs],
  );

  const onboardingSteps = useMemo(
    () => [
      {
        label: "Set your stage name & bio",
        done: Boolean(displayName.trim() && bio.trim()),
        tip: "Tell listeners your story and ministry.",
      },
      {
        label: "Add an artist studio photo",
        done: Boolean(photoURL && photoURL !== "/default-cover.jpg"),
        tip: "Profiles with photos get more plays & shares.",
      },
      {
        label: "Upload your first gospel song",
        done: songs.length > 0,
        tip: "Drop your MP3 + square cover in Release Studio.",
        href: "/upload",
      },
      {
        label: "Learn how to monetize",
        done: songs.some((s) => s.adRevenueEnabled || s.premiumEnabled),
        tip: "Earn 80% on lossless sales & sponsorships.",
        href: "/monetize",
      },
    ],
    [bio, displayName, photoURL, songs],
  );

  const completionPct = Math.round(
    (onboardingSteps.filter((s) => s.done).length / onboardingSteps.length) *
      100,
  );

  async function handleSaveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user) return;

    try {
      setSaving(true);
      setMessage("");

      let nextPhotoURL = photoURL;
      let nextCoverURL = coverURL;

      if (photoFile) {
        const photoRef = ref(
          storage,
          `artists/${user.uid}/profile_${Date.now()}_${photoFile.name}`,
        );
        await uploadBytes(photoRef, photoFile);
        nextPhotoURL = await getDownloadURL(photoRef);
      }

      if (coverFile) {
        const coverRef = ref(
          storage,
          `artists/${user.uid}/cover_${Date.now()}_${coverFile.name}`,
        );
        await uploadBytes(coverRef, coverFile);
        nextCoverURL = await getDownloadURL(coverRef);
      }

      await setDoc(
        doc(db, "artists", user.uid),
        {
          displayName: displayName.trim(),
          stageName: displayName.trim(),
          bio: bio.trim(),
          ministry: ministry.trim(),
          location: location.trim(),
          email: user.email || "",
          photoURL: nextPhotoURL,
          coverURL: nextCoverURL,
          updatedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
        },
        { merge: true },
      );

      setPhotoURL(nextPhotoURL);
      setCoverURL(nextCoverURL);
      setPhotoFile(null);
      setCoverFile(null);
      setMessage("Profile updated successfully.");
    } catch (error: unknown) {
      console.error("Failed to save profile:", error);
      setMessage(
        error instanceof Error ? error.message : "Failed to save profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  function startEditSong(song: Song) {
    setEditingSongId(song.id);
    setEditTitle(song.title || "");
    setEditArtist(song.artist || "");
    setEditGenre(song.genre || "");
  }

  function cancelEditSong() {
    setEditingSongId(null);
    setEditTitle("");
    setEditArtist("");
    setEditGenre("");
  }

  async function handleSaveSong(songId: string) {
    try {
      setSongActionLoading(songId);
      await updateSongDetails(songId, {
        title: editTitle.trim(),
        artist: editArtist.trim(),
        genre: editGenre.trim(),
      });
      cancelEditSong();
    } catch (error) {
      console.error(error);
      alert("Failed to update song.");
    } finally {
      setSongActionLoading(null);
    }
  }

  async function handleDeleteSong(song: Song) {
    const ok = confirm(`Delete "${song.title}"?`);
    if (!ok) return;

    try {
      setSongActionLoading(song.id);
      await deleteSong(song.id, song.audioURL, song.coverURL);
    } catch (error) {
      console.error(error);
      alert("Failed to delete song.");
    } finally {
      setSongActionLoading(null);
    }
  }

  if (loading) {
    return (
      <SiteShell title="Profile" showTitle={false}>
        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-8 text-white/70">
          Loading your musical profile...
        </div>
      </SiteShell>
    );
  }

  if (!user) {
    return (
      <SiteShell title="Profile" showTitle={false}>
        <div className="library-empty">
          <Disc3 size={38} className="text-[#60e1c1]" />
          <h1>Your Musical Profile</h1>
          <p>Sign in to customize your artist page, upload songs, and track plays.</p>
          <Link href="/auth" className="music-primary">
            Sign in / Join Free
          </Link>
        </div>
      </SiteShell>
    );
  }

  return (
    <SiteShell title="Profile" showTitle={false}>
      <div className="profile-workspace mx-auto w-full max-w-6xl space-y-7 pb-20">
        {/* MUSICAL PROFILE BANNER */}
        <section className="overflow-hidden rounded-[30px] border border-white/10 bg-white/[0.03]">
          <div className="relative h-48 w-full md:h-56">
            <img
              src={coverURL || "/default-cover.jpg"}
              alt="Artist banner"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#140b14] via-[#140b14]/50 to-transparent" />
            <div className="absolute right-5 top-5 flex flex-wrap gap-2">
              <Link
                href={`/artist/${encodeURIComponent(user.uid)}`}
                className="rounded-full border border-white/20 bg-black/50 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur transition hover:bg-black/75"
              >
                View Public Artist Page
              </Link>
              {isAdmin && (
                <Link
                  href="/admin"
                  className="rounded-full bg-[#60e1c1] px-3.5 py-1.5 text-xs font-bold text-[#081b15]"
                >
                  Admin Analytics
                </Link>
              )}
            </div>
          </div>

          <div className="relative px-6 pb-6">
            <div className="-mt-14 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                <img
                  src={photoURL || "/default-cover.jpg"}
                  alt="Profile"
                  onError={(event) => {
                    if (!event.currentTarget.src.endsWith("/default-cover.jpg"))
                      event.currentTarget.src = "/default-cover.jpg";
                  }}
                  className="h-28 w-28 rounded-3xl border-4 border-[#140b14] bg-[#241422] object-cover shadow-2xl"
                />
                <div className="pb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-extrabold text-white md:text-3xl">
                      {displayName || "New Gospel Artist"}
                    </h1>
                    {isAdmin && (
                      <span className="rounded-full border border-emerald-300/30 bg-emerald-300/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-emerald-200">
                        Admin
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-white/55">
                    {ministry ? `${ministry} • ` : ""}
                    {location ? `${location} • ` : ""}
                    {user.email}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-center">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-white/45">
                    Plays
                  </div>
                  <div className="mt-1 text-xl font-extrabold tabular-nums text-[#60e1c1]">
                    {totalPlays.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-center">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-white/45">
                    Live
                  </div>
                  <div className="mt-1 text-xl font-extrabold tabular-nums text-white">
                    {liveCount}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-center">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-white/45">
                    Profile
                  </div>
                  <div className="mt-1 text-xl font-extrabold tabular-nums text-white">
                    {completionPct}%
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* INTELLIGENT ARTIST ONBOARDING COACH */}
        <section className="rounded-[26px] border border-[#60e1c1]/20 bg-gradient-to-r from-[#60e1c1]/10 via-purple-500/10 to-transparent p-5 md:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#60e1c1]">
                <Sparkles size={14} />
                Smart Studio Guide ({completionPct}% Complete)
              </div>
              <h2 className="mt-1 text-lg font-bold text-white">
                {completionPct === 100
                  ? "Your artist studio is fully ready to grow!"
                  : "Complete these steps to launch and earn on ALOSMusic"}
              </h2>
            </div>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("alos:assistant-open", {
                    detail: {
                      prompt:
                        "Guide me step-by-step as a new artist on ALOSMusic to set up my profile, upload my first song, and start earning.",
                    },
                  }),
                )
              }
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#60e1c1] px-4 py-2.5 text-xs font-extrabold text-[#081b15] transition hover:bg-[#80f0d5]"
            >
              <MessageSquareHeart size={15} />
              Ask ALOS AI Coach
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {onboardingSteps.map((step) => (
              <div
                key={step.label}
                className={`rounded-2xl border p-3.5 ${
                  step.done
                    ? "border-[#60e1c1]/25 bg-[#60e1c1]/10"
                    : "border-white/10 bg-black/30"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">
                    {step.label}
                  </span>
                  <CheckCircle2
                    size={16}
                    className={step.done ? "text-[#60e1c1]" : "text-white/25"}
                  />
                </div>
                <p className="mt-1 text-[11px] leading-5 text-white/55">
                  {step.tip}
                </p>
                {step.href && !step.done && (
                  <Link
                    href={step.href}
                    className="mt-2 inline-block text-[11px] font-bold text-[#60e1c1] hover:underline"
                  >
                    Start now &rarr;
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-[0.95fr_1.25fr]">
          {/* EDIT PROFILE CARD */}
          <section className="rounded-[26px] border border-white/10 bg-white/[0.03] p-6">
            <h2 className="mb-4 text-lg font-bold text-white">
              Artist Identity
            </h2>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-white/60">
                  Stage / Artist Name
                </span>
                <input
                  type="text"
                  placeholder="Display name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black/45 px-4 py-3 text-sm text-white outline-none focus:border-[#60e1c1]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-white/60">
                  Artist Bio &amp; Testimony
                </span>
                <textarea
                  placeholder="Share your musical calling and story..."
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={4}
                  className="w-full rounded-xl border border-white/15 bg-black/45 px-4 py-3 text-sm text-white outline-none focus:border-[#60e1c1]"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-white/60">
                    Ministry / Church
                  </span>
                  <input
                    type="text"
                    placeholder="Ministry or choir"
                    value={ministry}
                    onChange={(e) => setMinistry(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/45 px-4 py-3 text-sm text-white outline-none focus:border-[#60e1c1]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-white/60">
                    City / Country
                  </span>
                  <input
                    type="text"
                    placeholder="e.g., Lusaka, Zambia"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/45 px-4 py-3 text-sm text-white outline-none focus:border-[#60e1c1]"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-white/70">
                  <span className="font-semibold">Profile photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                    className="mt-2 block w-full text-xs text-white"
                  />
                </label>

                <label className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-white/70">
                  <span className="font-semibold">Banner cover</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                    className="mt-2 block w-full text-xs text-white"
                  />
                </label>
              </div>

              {message && (
                <div className="rounded-xl border border-[#60e1c1]/25 bg-[#60e1c1]/10 px-4 py-3 text-xs font-medium text-emerald-100">
                  {message}
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-[#60e1c1] px-6 py-3 text-xs font-extrabold text-[#081b15] transition hover:bg-[#80f0d5] disabled:opacity-50"
              >
                <Save size={15} /> {saving ? "Saving..." : "Save Profile"}
              </button>
            </form>
          </section>

          {/* MY SONGS */}
          <section className="rounded-[26px] border border-white/10 bg-white/[0.03] p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">My Releases</h2>
                <p className="text-xs text-white/50">
                  Synced play counts &amp; instant playback controls.
                </p>
              </div>
              <div className="flex gap-2">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
                >
                  <Wallet size={14} />
                  Earnings
                </Link>
                <Link
                  href="/upload"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#60e1c1] px-3.5 py-2 text-xs font-bold text-[#081b15] hover:bg-[#80f0d5]"
                >
                  <UploadCloud size={14} />
                  Upload
                </Link>
              </div>
            </div>

            {songs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-black/25 p-8 text-center">
                <Disc3 size={30} className="mx-auto text-white/30" />
                <p className="mt-3 text-sm font-semibold text-white">
                  No songs uploaded yet
                </p>
                <p className="mt-1 text-xs text-white/50">
                  Drop your first gospel track to start building your audience.
                </p>
                <Link
                  href="/upload"
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#60e1c1] px-5 py-2.5 text-xs font-bold text-[#081b15]"
                >
                  <UploadCloud size={14} />
                  Upload First Track
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {songs.map((song) => {
                  const isEditing = editingSongId === song.id;
                  const isBusy = songActionLoading === song.id;
                  const isActive = activeSongId === song.id;

                  return (
                    <div
                      key={song.id}
                      className={`rounded-2xl border p-3.5 transition ${
                        isActive
                          ? "border-[#60e1c1]/40 bg-[#60e1c1]/8"
                          : "border-white/10 bg-black/25 hover:bg-white/[0.04]"
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <OptimizedCover
                          src={song.coverURL}
                          alt={song.title || "Song cover"}
                          width={64}
                          height={64}
                          sizes="64px"
                          className="h-14 w-14 shrink-0 rounded-xl object-cover"
                        />

                        <div className="min-w-0 flex-1">
                          {isEditing ? (
                            <div className="space-y-2">
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                placeholder="Song title"
                                className="w-full rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-white outline-none"
                              />
                              <input
                                type="text"
                                value={editArtist}
                                onChange={(e) => setEditArtist(e.target.value)}
                                placeholder="Artist"
                                className="w-full rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-white outline-none"
                              />
                              <input
                                type="text"
                                value={editGenre}
                                onChange={(e) => setEditGenre(e.target.value)}
                                placeholder="Genre"
                                className="w-full rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-white outline-none"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-2">
                                <Link
                                  href={`/song/${encodeURIComponent(song.id)}`}
                                  className="truncate text-sm font-bold text-white hover:text-[#60e1c1]"
                                >
                                  {song.title || "Untitled"}
                                </Link>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    publishable(song)
                                      ? "bg-emerald-400/15 text-emerald-200"
                                      : "bg-amber-400/15 text-amber-200"
                                  }`}
                                >
                                  {publishable(song) ? "Live" : "Pending"}
                                </span>
                              </div>
                              <div className="truncate text-xs text-white/55">
                                {song.artist} &bull; {song.genre || "Gospel"}
                              </div>
                              <div className="mt-1">
                                <SongMetrics song={song} />
                              </div>
                            </>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
                              isActive && isPlaying
                                ? "bg-[#60e1c1] text-[#081b15]"
                                : "border border-white/15 bg-white/5 text-white hover:bg-[#60e1c1] hover:text-[#081b15]"
                            }`}
                            title={isActive && isPlaying ? "Pause" : "Play"}
                            aria-label={
                              isActive && isPlaying
                                ? `Pause ${song.title}`
                                : `Play ${song.title}`
                            }
                            disabled={!song.audioURL}
                            onClick={() => {
                              if (isActive) {
                                window.dispatchEvent(
                                  new CustomEvent("alos:player-control", {
                                    detail: { action: "toggle" },
                                  }),
                                );
                              } else {
                                playMusic(song, songs);
                              }
                            }}
                          >
                            {isActive && isPlaying ? (
                              <Pause size={16} fill="currentColor" />
                            ) : (
                              <Play size={16} fill="currentColor" />
                            )}
                          </button>

                          {!isEditing && (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditSong(song)}
                                disabled={isBusy}
                                className="music-icon"
                                title="Edit song"
                                aria-label="Edit song"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteSong(song)}
                                disabled={isBusy}
                                className="music-icon text-red-300"
                                title="Delete song"
                                aria-label="Delete song"
                              >
                                <Trash2 size={15} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {isEditing && (
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => void handleSaveSong(song.id)}
                            disabled={isBusy}
                            className="rounded-lg bg-[#60e1c1] px-3.5 py-1.5 text-xs font-bold text-[#081b15]"
                          >
                            {isBusy ? "Saving..." : "Save changes"}
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditSong}
                            disabled={isBusy}
                            className="rounded-lg border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-white"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </SiteShell>
  );
}
