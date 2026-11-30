import type { Metadata } from "next";
import Link from "next/link";
import SiteShell from "@/components/Site/SiteShell";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms governing streaming, artist uploads, monetization, and purchases on ALOSMusic.",
  alternates: { canonical: "/terms" },
};

export default function TermsOfServicePage() {
  return (
    <SiteShell title="Terms of Service" showTitle={false}>
      <article className="mx-auto max-w-3xl space-y-6 rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-sm leading-7 text-white/75 md:p-10">
        <header className="space-y-2 border-b border-white/10 pb-5">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#60e1c1]">
            Platform Agreement
          </span>
          <h1 className="text-3xl font-bold text-white">Terms of Service</h1>
          <p className="text-xs text-white/45">
            Effective date: December 2026 &bull; ALOSMusic (alosmusic.com)
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">
            1. Gospel Content Standard
          </h2>
          <p>
            ALOSMusic is dedicated to uplifting gospel and Christian worship
            music across Africa. Every uploaded release is held for content,
            audio-quality, and rights review prior to publication. Secular,
            hateful, or unauthorized recordings will be rejected or removed.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">
            2. Artist Ownership &amp; Revenue Share
          </h2>
          <p>
            Artists retain full ownership of their recordings and compositions.
            By uploading, you grant ALOSMusic a non-exclusive license to stream
            your release and fulfill verified purchases. Artist revenue shares
            from verified master sales and settled direct sponsorships are
            recorded transparently in the Artist Dashboard ledger.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">
            3. Purchases, Downloads &amp; Refunds
          </h2>
          <p>
            High-quality lossless downloads (WAV/FLAC) are delivered via
            time-limited signed URLs after server-verified payment via Card or
            Mobile Money. Because digital audio masters are delivered
            immediately upon confirmation, refunds are only issued for verified
            duplicate charges or undelivered files. Contact{" "}
            <a
              href="mailto:info@alosmusic.com"
              className="text-[#60e1c1] underline"
            >
              info@alosmusic.com
            </a>{" "}
            with your order reference for support.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">
            4. Fair Play &amp; Anti-Fraud
          </h2>
          <p>
            Automated streaming, bot traffic, or artificial manipulation of play
            counts is strictly prohibited and may result in play deductions,
            forfeiture of disputed revenue, or account suspension.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">
            5. Related Policies
          </h2>
          <p>
            Please also review our{" "}
            <Link href="/privacy" className="text-[#60e1c1] underline">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/copyright" className="text-[#60e1c1] underline">
              Copyright &amp; DMCA Policy
            </Link>
            .
          </p>
        </section>
      </article>
    </SiteShell>
  );
}
