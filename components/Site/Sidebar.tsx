"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import {
  BarChart3,
  Compass,
  Flame,
  Heart,
  Home,
  LayoutDashboard,
  ListMusic,
  LogOut,
  ShieldCheck,
  Sparkles,
  Star,
  UploadCloud,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { auth } from "@/lib/firebase-client";

const DISCOVER_NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/browse", label: "Browse", icon: Compass },
  { href: "/charts", label: "Charts", icon: BarChart3 },
  { href: "/trending", label: "Trending", icon: Flame },
  { href: "/artists", label: "Artists", icon: Users },
  { href: "/playlists", label: "Playlists", icon: ListMusic },
  { href: "/reviews", label: "Rate & Reviews", icon: Star },
];

const LIBRARY_NAV = [
  { href: "/library", label: "Your Library", icon: Heart },
  { href: "/profile", label: "My Profile", icon: UserRound },
];

const STUDIO_NAV = [
  { href: "/upload", label: "Upload Music", icon: UploadCloud },
  { href: "/dashboard", label: "Artist Studio", icon: Wallet },
  { href: "/monetize", label: "Monetize Guide", icon: Sparkles },
];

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

  const renderGroup = (
    heading: string,
    items: { href: string; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }[],
  ) => (
    <div className="space-y-1">
      <div className="px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.22em] text-white/35">
        {heading}
      </div>
      {items.map((nav) => {
        const active =
          nav.href === "/"
            ? pathname === "/"
            : pathname === nav.href || pathname.startsWith(`${nav.href}/`);
        const Icon = nav.icon;
        return (
          <Link
            key={nav.href}
            href={nav.href}
            className={`group flex items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-200 ${
              active
                ? "border border-[#60e1c1]/25 bg-gradient-to-r from-[#60e1c1]/18 via-[#60e1c1]/8 to-transparent text-white shadow-[0_0_20px_rgba(96,225,193,0.12)]"
                : "border border-transparent text-white/65 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <span className="flex items-center gap-3">
              <Icon
                size={16}
                className={
                  active
                    ? "text-[#60e1c1]"
                    : "text-white/45 transition group-hover:text-[#60e1c1]"
                }
              />
              <span>{nav.label}</span>
            </span>
            {active && (
              <span className="tiny-equalizer scale-75" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );

  return (
    <div className="flex h-full flex-col px-3 py-3">
      <nav aria-label="Primary navigation" className="flex-1 space-y-2">
        {renderGroup("Discover", DISCOVER_NAV)}
        {renderGroup("Your Music", LIBRARY_NAV)}
        {renderGroup("Creator Studio", STUDIO_NAV)}

        {isModerator &&
          renderGroup("Management", [
            { href: "/admin", label: "Admin Analytics", icon: LayoutDashboard },
            { href: "/moderation", label: "Moderation Queue", icon: ShieldCheck },
          ])}
      </nav>

      <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
        <div className="rounded-2xl border border-[#60e1c1]/20 bg-gradient-to-br from-[#60e1c1]/12 via-purple-500/10 to-transparent p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-white">
            <Sparkles size={14} className="text-[#60e1c1]" />
            Earn from your music
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-white/60">
            Keep 80% of lossless sales &amp; sponsor revenue via Card and Mobile Money.
          </p>
          <Link
            href="/monetize"
            className="mt-2.5 inline-flex w-full items-center justify-center rounded-lg bg-[#60e1c1] py-1.5 text-xs font-bold text-[#081b15] transition hover:bg-[#80f0d5]"
          >
            How Monetization Works
          </Link>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut size={14} />
            Sign out
          </button>
        ) : (
          <button
            type="button"
            onClick={onAuth}
            className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
          >
            Sign in / Join Free
          </button>
        )}
      </div>
    </div>
  );
}
