import type { Metadata } from "next";
import Link from "next/link";
import SiteShell from "@/components/Site/SiteShell";

export const metadata: Metadata = {
  title: "Copyright & DMCA Policy",
  description:
    "How ALOSMusic protects music creators, detects duplicate recordings, and handles copyright takedown notices.",
  alternates: { canonical: "/copyright" },
};

export default function CopyrightPolicyPage() {
  return (
    <SiteShell title="Copyright & DMCA Policy" showTitle={false}>
      <article className="mx-auto max-w-3xl space-y-6 rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-sm leading-7 text-white/75 md:p-10">
        <header className="space-y-2 border-b border-white/10 pb-5">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#60e1c1]">
            Rights Protection
          </span>
          <h1 className="text-3xl font-bold text-white">
            Copyright &amp; DMCA Policy
          </h1>
          <p className="text-xs text-white/45">
            ALOSMusic Rights &amp; Content Integrity Team
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">
            1. Zero Tolerance for Unauthorized Uploads
          </h2>
          <p>
            Every artist uploading to ALOSMusic must own or hold verifiable
            distribution rights for the recording, beat/instrumental, lyrics,
            and cover artwork. Uploads undergo hash verification, metadata
            inspection, and moderation review before going live.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">
            2. Submitting a Copyright Takedown Notice
          </h2>
          <p>
            If you believe a recording on ALOSMusic infringes your copyright,
            submit a report directly via our{" "}
            <Link href="/report" className="text-[#60e1c1] underline">
              Content &amp; Rights Report Form
            </Link>{" "}
            or email{" "}
            <a
              href="mailto:info@alosmusic.com?subject=Copyright%20Takedown%20Notice"
              className="text-[#60e1c1] underline"
            >
              info@alosmusic.com
            </a>{" "}
            with:
          </p>
          <ul className="list-disc space-y-1 pl-6 text-white/70">
            <li>Exact URL or song title on ALOSMusic.</li>
            <li>Proof of ownership (ISRC, distributor release link, or label documentation).</li>
            <li>Your full legal name, role (artist, manager, label), and contact details.</li>
            <li>A good-faith statement that the use is unauthorized.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">
            3. Review, Removal &amp; Repeat Infringers
          </h2>
          <p>
            Valid copyright claims place the disputed release into immediate
            hold/removal from playback and commerce while our moderation team
            verifies ownership. Accounts with repeat verified infringements may
            be permanently suspended.
          </p>
        </section>
      </article>
    </SiteShell>
  );
}
