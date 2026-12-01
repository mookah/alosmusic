import Link from "next/link";
import SiteShell from "@/components/Site/SiteShell";

export default function NotFound() {
  return (
    <SiteShell title="Page Not Found" showTitle={false}>
      <div className="mx-auto my-12 max-w-xl rounded-[28px] border border-white/10 bg-gradient-to-br from-[#23142e] via-[#171122] to-[#0f1d1b] p-8 text-center text-white shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
        <div className="text-xs font-bold uppercase tracking-[0.25em] text-[#60e1c1]">
          404 · ALOSMusic
        </div>
        <h1 className="mt-2 text-3xl font-black tracking-tight">
          We couldn&apos;t find that page
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-white/65">
          The link may have moved or been mistyped. Jump back into Africa&apos;s
          gospel music catalog or visit our community reviews page below.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="rounded-xl bg-[#60e1c1] px-5 py-2.5 text-xs font-bold text-[#081b15] transition hover:bg-[#80f0d5]"
          >
            Back to Home
          </Link>
          <Link
            href="/reviews"
            className="rounded-xl border border-amber-400/30 bg-amber-400/15 px-5 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/25"
          >
            ★ Community Reviews
          </Link>
          <Link
            href="/browse"
            className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"
          >
            Browse Music
          </Link>
        </div>
      </div>
    </SiteShell>
  );
}
