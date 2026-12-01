"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { Menu, ShieldCheck, UserRound, X } from "lucide-react";
import { auth } from "@/lib/firebase-client";
import LogoMark from "./LogoMark";

const DRAWER_LINKS = [
  { href: "/", label: "Home" },
  { href: "/browse", label: "Browse Music" },
  { href: "/charts", label: "Charts" },
  { href: "/artists", label: "Artists" },
  { href: "/library", label: "Your Library" },
  { href: "/trending", label: "Trending" },
  { href: "/playlists", label: "Playlists" },
  { href: "/reviews", label: "Rate & Reviews" },
  { href: "/upload", label: "Upload Release" },
  { href: "/monetize", label: "Monetize Guide" },
  { href: "/dashboard", label: "Artist Studio & Earnings" },
  { href: "/profile", label: "My Profile" },
];

export default function MobileHeader({ onAuth }: { onAuth: () => void }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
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

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  let variant: "calm" | "active" | "equalizer" = "active";
  if (pathname === "/") variant = "equalizer";

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#180f18]/90 backdrop-blur-xl md:hidden">
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/85 transition hover:bg-white/10"
            >
              <Menu size={18} />
            </button>

            <LogoMark href="/" size={44} variant={variant} />

            <div className="min-w-0">
              <Link
                href="/"
                className="block truncate text-base font-extrabold tracking-[0.1em] text-white"
              >
                ALOSMUSIC
              </Link>
              <div className="truncate text-[10px] text-white/55">
                Africa&apos;s Gospel Sound
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/upload"
              className="rounded-lg bg-[#60e1c1] px-3 py-1.5 text-xs font-semibold text-[#081b15] transition hover:bg-[#80f0d5]"
            >
              Upload
            </Link>

            {user ? (
              <Link
                href="/profile"
                aria-label="Account profile"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-[#60e1c1]"
              >
                <UserRound size={16} />
              </Link>
            ) : (
              <button
                type="button"
                onClick={onAuth}
                className="rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      {menuOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm md:hidden"
          onClick={() => setMenuOpen(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="flex h-full w-[82%] max-w-[310px] flex-col border-r border-white/10 bg-[#170e17] p-5 text-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <LogoMark size={42} variant="active" />
                <div>
                  <div className="text-sm font-extrabold tracking-[0.14em]">
                    ALOSMUSIC
                  </div>
                  <div className="text-[11px] text-white/50">
                    Stream, upload, earn
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/80"
              >
                <X size={18} />
              </button>
            </div>

            <nav className="mt-4 flex-1 space-y-1 overflow-y-auto">
              {DRAWER_LINKS.map((link) => {
                const active =
                  link.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMenuOpen(false)}
                    className={`block rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                      active
                        ? "bg-[#60e1c1]/15 text-[#60e1c1]"
                        : "text-white/80 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}

              {isModerator && (
                <>
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#60e1c1] hover:bg-white/5"
                  >
                    <ShieldCheck size={16} />
                    Admin Analytics
                  </Link>
                  <Link
                    href="/moderation"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium text-emerald-300 hover:bg-white/5"
                  >
                    <ShieldCheck size={16} />
                    Moderation Queue
                  </Link>
                </>
              )}

              <div className="mt-4 border-t border-white/10 pt-4 text-xs text-white/50">
                <div className="flex flex-wrap gap-3 px-2">
                  <Link href="/privacy" onClick={() => setMenuOpen(false)}>
                    Privacy
                  </Link>
                  <Link href="/terms" onClick={() => setMenuOpen(false)}>
                    Terms
                  </Link>
                  <Link href="/copyright" onClick={() => setMenuOpen(false)}>
                    Copyright
                  </Link>
                </div>
              </div>
            </nav>

            <div className="border-t border-white/10 pt-4">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void signOut(auth);
                  }}
                  className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-white"
                >
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onAuth();
                  }}
                  className="w-full rounded-xl bg-[#60e1c1] py-2.5 text-sm font-semibold text-[#081b15]"
                >
                  Sign in / Create account
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
