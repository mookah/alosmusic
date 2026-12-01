"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { LogOut, UserRound } from "lucide-react";
import { auth } from "@/lib/firebase-client";

export default function Topbar({ onAuth }: { onAuth?: () => void }) {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  const navItem = (href: string, label: string) => {
    const active = pathname === href;

    return (
      <Link
        href={href}
        className={`relative text-sm font-medium transition-all duration-200 ${
          active
            ? "text-white"
            : "text-white/70 hover:text-white hover:drop-shadow-[0_0_8px_rgba(96,225,193,0.45)]"
        }`}
      >
        {label}

        {active && (
          <span className="absolute -bottom-2 left-0 h-[2px] w-full rounded-full bg-[#60e1c1]" />
        )}
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-black/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 md:px-6">
        <div className="flex items-center gap-8">
          <Link href="/" className="group flex items-center gap-3">
            <div className="relative">
              <div className="absolute inset-0 rounded-2xl bg-emerald-300/20 blur-xl transition duration-500 group-hover:bg-emerald-300/30" />
              <div className="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-black/75 p-1 shadow-[0_0_30px_rgba(96,225,193,0.2)] transition-all duration-300 group-hover:scale-105">
                <Image
                  src="/logo.png"
                  alt="ALOSMusic"
                  width={48}
                  height={48}
                  className="h-full w-full object-contain transition duration-500 group-hover:scale-105"
                  priority
                />
              </div>
            </div>

            <div className="hidden sm:block">
              <div className="bg-gradient-to-r from-white via-emerald-100 to-teal-200 bg-clip-text text-xl font-black tracking-[0.18em] text-transparent">
                ALOSMUSIC
              </div>

              <div className="mt-0.5 flex items-end gap-1">
                <span className="h-2 w-1 animate-pulse rounded-full bg-emerald-400" />
                <span className="h-3 w-1 animate-pulse rounded-full bg-teal-300 [animation-delay:120ms]" />
                <span className="h-2 w-1 animate-pulse rounded-full bg-cyan-300 [animation-delay:240ms]" />
                <span className="h-4 w-1 animate-pulse rounded-full bg-emerald-200 [animation-delay:360ms]" />
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-5 xl:flex">
            {navItem("/", "Home")}
            {navItem("/browse", "Browse")}
            {navItem("/charts", "Charts")}
            {navItem("/artists", "Artists")}
            {navItem("/dashboard", "Dashboard")}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/monetize"
            className="hidden rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-2 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-400/15 xl:block"
          >
            Monetize
          </Link>

          <Link
            href="/upload"
            className="rounded-xl bg-[#60e1c1] px-4 py-2 text-sm font-semibold text-[#081b15] shadow-[0_8px_30px_rgba(96,225,193,0.18)] transition hover:scale-[1.02] hover:bg-[#80f0d5]"
          >
            Upload
          </Link>

          {user ? (
            <>
              <Link
                href="/profile"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-sm text-white transition hover:bg-white/10"
              >
                <UserRound size={16} className="text-[#60e1c1]" />
                <span className="max-w-[120px] truncate">
                  {user.displayName || user.email?.split("@")[0] || "Account"}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => void signOut(auth)}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 p-2 text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onAuth}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-white transition hover:bg-white/10"
              >
                Log in
              </button>

              <Link
                href="/auth"
                className="hidden rounded-xl border border-emerald-300/25 bg-emerald-300/10 px-4 py-2 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-300/15 xl:block"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
