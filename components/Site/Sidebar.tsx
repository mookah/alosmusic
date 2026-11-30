"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { Library, Search, ShieldCheck } from "lucide-react";
import { auth } from "@/lib/firebase-client";

export default function Sidebar({ onAuth }: { onAuth: () => void }) {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [isModerator, setIsModerator] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(auth, async (current) => {
      setUser(current);
      if (!current) {
        setIsModerator(false);
        return;
      }
      try {
        const token = await current.getIdTokenResult();
        setIsModerator(
          token.claims.admin === true || token.claims.moderator === true,
        );
      } catch {
        setIsModerator(false);
      }
    });
  }, []);

  const item = (href: string) =>
    `block rounded-xl px-3 py-2.5 text-sm transition ${
      pathname === href
        ? "bg-white/10 text-white"
        : "text-white/70 hover:bg-white/5 hover:text-white"
    }`;

  return (
    <div className="h-full px-4 py-5">
      <div className="mb-3 text-xs uppercase tracking-[0.18em] text-white/40">
        Menu
      </div>

      <div className="space-y-1">
        <Link className={item("/")} href="/">
          Home
        </Link>

        <Link className={item("/dashboard")} href="/dashboard">
          Artist Dashboard
        </Link>

        <Link className={item("/browse")} href="/browse">
          <span className="flex items-center gap-2">
            <Search size={17} />
            Browse
          </span>
        </Link>

        <Link className={item("/library")} href="/library">
          <span className="flex items-center gap-2">
            <Library size={17} />
            Your Library
          </span>
        </Link>

        <Link className={item("/trending")} href="/trending">
          Trending
        </Link>

        <Link className={item("/artists")} href="/artists">
          Artists
        </Link>

        <Link className={item("/playlists")} href="/playlists">
          Playlists
        </Link>

        <Link className={item("/charts")} href="/charts">
          Charts
        </Link>

        <Link className={item("/upload")} href="/upload">
          Upload
        </Link>

        <Link className={item("/profile")} href="/profile">
          My Profile
        </Link>

        {isModerator && (
          <Link className={item("/moderation")} href="/moderation">
            <span className="flex items-center gap-2 text-emerald-300">
              <ShieldCheck size={16} />
              Moderation Queue
            </span>
          </Link>
        )}
      </div>

      <div className="mt-6 border-t border-white/10 pt-6">
        {user ? (
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-medium transition hover:bg-white/10"
          >
            Sign out
          </button>
        ) : (
          <button
            type="button"
            onClick={onAuth}
            className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-medium transition hover:bg-white/10"
          >
            Sign in
          </button>
        )}

        <div className="mt-2 text-[11px] leading-relaxed text-white/40">
          Upload, monetize, track streams, and share releases across Africa.
        </div>
      </div>
    </div>
  );
}
