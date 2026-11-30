import type { Metadata } from "next";
import Link from "next/link";
import SiteShell from "@/components/Site/SiteShell";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How ALOSMusic collects, protects, and uses listener and artist data across Africa.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPolicyPage() {
  return (
    <SiteShell title="Privacy Policy" showTitle={false}>
      <article className="mx-auto max-w-3xl space-y-6 rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-sm leading-7 text-white/75 md:p-10">
        <header className="space-y-2 border-b border-white/10 pb-5">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#60e1c1]">
            Trust &amp; Privacy
          </span>
          <h1 className="text-3xl font-bold text-white">Privacy Policy</h1>
          <p className="text-xs text-white/45">
            Effective date: December 2026 &bull; ALOSMusic (alosmusic.com)
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">
            1. Information We Collect
          </h2>
          <p>
            When you create an account, upload music, or purchase high-quality
            editions on ALOSMusic, we collect account credentials (email and
            profile details via Firebase Authentication), artist release
            metadata, and transaction references needed to fulfill orders and
            calculate artist earnings.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">
            2. Playback Verification &amp; Cookies
          </h2>
          <p>
            To prevent fraudulent play counts and ensure accurate artist
            royalty reporting, ALOSMusic uses a signed, HttpOnly listener cookie
            (`alos_listener`) and server-side listening sessions. We also use
            browser storage to keep your saved songs and playback queue
            available.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">
            3. Advertising &amp; Google AdSense
          </h2>
          <p>
            ALOSMusic displays gospel-safe direct sponsorships and Google
            AdSense advertisements to keep music streaming free for listeners.
            Third-party vendors, including Google, use cookies to serve ads
            based on prior visits to this website or other websites. You may opt
            out of personalized advertising at{" "}
            <a
              href="https://www.google.com/settings/ads"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#60e1c1] underline"
            >
              Google Ad Settings
            </a>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">
            4. Payments &amp; Mobile Money Processing
          </h2>
          <p>
            Card and Mobile Money payments are processed securely by licensed
            payment gateways (such as Flutterwave). ALOSMusic never stores full
            card numbers or Mobile Money PINs on its servers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">
            5. Your Rights &amp; Contact
          </h2>
          <p>
            You may request access to, correction of, or deletion of your
            personal data at any time by emailing{" "}
            <a
              href="mailto:info@alosmusic.com"
              className="text-[#60e1c1] underline"
            >
              info@alosmusic.com
            </a>
            . See also our{" "}
            <Link href="/terms" className="text-[#60e1c1] underline">
              Terms of Service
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
