"use client";

import Link from "next/link";
import Image from "next/image";
import SiteRatingBadge from "@/components/SiteRatingBadge";

export default function SiteFooter() {
  return (
    <footer className="mt-10 border-t border-white/10 pt-8 text-white/60">
      <div className="grid gap-8 md:grid-cols-4">
        <div className="md:col-span-2">
          <Link href="/" className="inline-flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-black/75 p-1 shadow-[0_0_24px_rgba(96,225,193,0.18)]">
              <Image
                src="/logo.png"
                alt="ALOSMusic"
                width={42}
                height={42}
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="text-base font-black tracking-[0.16em] text-white">
                ALOSMUSIC
              </div>
              <div className="text-[11px] text-[#60e1c1]">
                Africa&apos;s Gospel Sound
              </div>
            </div>
          </Link>

          <p className="mt-2 max-w-md text-xs leading-relaxed text-white/55">
            Africa&apos;s leading gospel music streaming and creator platform.
            Stream uplifting worship, discover independent African voices, and
            support artists directly.
          </p>

          <div className="mt-4">
            <div className="text-[11px] uppercase tracking-[0.2em] text-white/35">
              For Gospel Artists
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-white/50">
              Upload your music, track verified plays, sell lossless masters,
              and grow your audience across Africa.
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <Link
                href="/upload"
                className="inline-flex rounded-xl bg-[#60e1c1] px-4 py-2 text-xs font-semibold text-[#081b15] transition hover:bg-[#80f0d5]"
              >
                Upload Music
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
              >
                Artist Studio
              </Link>
              <SiteRatingBadge />
            </div>
          </div>
        </div>

        <div className="space-y-2 text-sm">
          <div className="text-[11px] uppercase tracking-[0.2em] text-white/35">
            Explore
          </div>
          <Link href="/" className="block hover:text-white">
            Home
          </Link>
          <Link href="/browse" className="block hover:text-white">
            Browse
          </Link>
          <Link href="/charts" className="block hover:text-white">
            Charts
          </Link>
          <Link href="/monetize" className="block text-[#60e1c1] hover:text-white">
            Monetize Guide
          </Link>
          <Link href="/artists" className="block hover:text-white">
            Artists
          </Link>
          <Link href="/reviews" className="block text-amber-300/90 hover:text-amber-200">
            Reviews &amp; Ratings
          </Link>
          <Link href="/library" className="block hover:text-white">
            Your Library
          </Link>
          <Link href="/profile" className="block hover:text-white">
            Profile
          </Link>
        </div>

        <div className="space-y-2 text-sm">
          <div className="text-[11px] uppercase tracking-[0.2em] text-white/35">
            Trust &amp; Legal
          </div>
          <Link href="/privacy" className="block hover:text-white">
            Privacy Policy
          </Link>
          <Link href="/terms" className="block hover:text-white">
            Terms of Service
          </Link>
          <Link href="/copyright" className="block hover:text-white">
            Copyright &amp; DMCA
          </Link>
          <Link href="/report" className="block hover:text-white">
            Report Content
          </Link>
          <a
            href="mailto:info@alosmusic.com"
            className="block pt-1 text-emerald-300/90 hover:text-emerald-200"
          >
            info@alosmusic.com
          </a>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-2 border-t border-white/10 pt-5 text-xs text-white/40 sm:flex-row sm:items-center sm:justify-between">
        <div>&copy; {new Date().getFullYear()} ALOSMUSIC. All rights reserved.</div>
        <div>Built for Gospel Artists &amp; Listeners Across Africa</div>
      </div>
    </footer>
  );
}
