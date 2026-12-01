import type { Metadata } from "next";
import Link from "next/link";
import {
  BadgeCheck,
  CheckCircle2,
  CreditCard,
  Disc3,
  Megaphone,
  Music2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UploadCloud,
  Wallet,
} from "lucide-react";
import SiteShell from "@/components/Site/SiteShell";

export const metadata: Metadata = {
  title: "Monetize Your Gospel Music — Artist Earnings Guide",
  description:
    "Learn how African gospel artists earn money on ALOSMusic: 80% artist share on lossless master sales, direct ad sponsorships, requirements, copyright review, and Card & Mobile Money payments.",
  alternates: { canonical: "/monetize" },
};

const EARNING_STREAMS = [
  {
    icon: Disc3,
    badge: "80% Artist Share",
    title: "High-Quality Master Sales",
    description:
      "Upload a genuine lossless WAV or FLAC master alongside your free streaming MP3. Fans buy your HQ edition using Mobile Money or Visa/Mastercard and 80% of the sale is credited directly to your Artist Studio ledger.",
  },
  {
    icon: Megaphone,
    badge: "Verified Settlement",
    title: "Direct Gospel-Safe Sponsorships",
    description:
      "Enable monetization on approved releases to qualify for direct advertiser and church/event campaign settlements distributed atomically to participating artists.",
  },
  {
    icon: Wallet,
    badge: "Live Tracking",
    title: "Verified Stream & Play Analytics",
    description:
      "Every qualified listening session is verified server-side with anti-duplicate protection so your stream counts stay trusted for charts, sponsorships, and royalty reporting.",
  },
  {
    icon: Sparkles,
    badge: "Expanding Across Africa",
    title: "Fan Tips & Pan-African Payouts",
    description:
      "Uploads remain 100% free during launch while we roll out automated Mobile Money & bank disbursements, fan tipping, and multi-currency checkout across Africa.",
  },
];

const REQUIREMENTS = [
  {
    title: "Streaming Audio (MP3)",
    detail: "At least 128 kbps bitrate, 44.1 kHz sample rate, minimum 20 seconds duration, under 100 MB.",
  },
  {
    title: "Optional HQ Master (For Sales)",
    detail: "Genuine lossless WAV or FLAC, 16-bit / 44.1 kHz or higher, matching the MP3 duration within 3 seconds, under 200 MB.",
  },
  {
    title: "Square Cover Artwork",
    detail: "Clean square image (1:1 aspect ratio), at least 600 × 600 pixels, under 10 MB, no third-party watermarks.",
  },
  {
    title: "Gospel Content & Rights Ownership",
    detail: "100% gospel / Christian worship message with submitted lyrics or instrumental licensing notes and confirmed ownership rights.",
  },
  {
    title: "Payout & Rights Details",
    detail: "Accurate rights owner name and your Mobile Money / payout contact details stored privately in your release assets.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Complete Your Artist Profile",
    text: "Sign in, add your stage name, ministry/bio, location, and studio photo so listeners recognize your brand.",
    href: "/profile",
    cta: "Open Profile",
  },
  {
    step: "02",
    title: "Upload Your Release",
    text: "Drop your MP3, square cover art, lyrics, and optional WAV/FLAC master priced in ZMW.",
    href: "/upload",
    cta: "Upload Music",
  },
  {
    step: "03",
    title: "Gospel, Quality & Copyright Check",
    text: "Our review team verifies audio fidelity, gospel alignment, and duplicate/rights clearance before publishing live.",
    href: "/copyright",
    cta: "Rights Policy",
  },
  {
    step: "04",
    title: "Share & Track Earnings",
    text: "Share your /song link on WhatsApp and socials, watch verified plays grow, and track every sale in Artist Studio.",
    href: "/dashboard",
    cta: "Artist Studio",
  },
];

export default function MonetizeGuidePage() {
  return (
    <SiteShell title="Monetize Your Music" showTitle={false}>
      <div className="mx-auto max-w-6xl space-y-10 pb-20">
        {/* HERO */}
        <section className="relative overflow-hidden rounded-[32px] border border-white/10 bg-gradient-to-br from-[#3c1934] via-[#1c101c] to-[#100b10] p-7 md:p-11">
          <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#60e1c1]/15 blur-[110px]" />
          <div className="relative max-w-3xl space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#60e1c1]/25 bg-[#60e1c1]/10 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#60e1c1]">
              <Sparkles size={13} />
              ALOSMusic Creator Monetization
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white md:text-5xl">
              Turn your gospel music into sustainable income across Africa.
            </h1>
            <p className="max-w-2xl text-sm leading-7 text-white/70 md:text-base">
              Keep <strong className="text-white">80%</strong> of verified
              high-quality master sales and direct sponsor settlements. Listeners
              pay effortlessly via{" "}
              <strong className="text-white">Mobile Money</strong> and{" "}
              <strong className="text-white">Debit / Credit Card</strong>.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/upload"
                className="inline-flex items-center gap-2 rounded-full bg-[#60e1c1] px-6 py-3 text-sm font-bold text-[#081b15] transition hover:bg-[#80f0d5]"
              >
                <UploadCloud size={17} />
                Upload &amp; Start Earning
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                <Wallet size={17} />
                View Artist Studio
              </Link>
            </div>
          </div>
        </section>

        {/* HOW YOU EARN */}
        <section className="space-y-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#60e1c1]">
              Revenue Streams
            </span>
            <h2 className="mt-1 text-2xl font-bold text-white md:text-3xl">
              How artists earn on ALOSMusic
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {EARNING_STREAMS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-[24px] border border-white/10 bg-white/[0.03] p-6 transition hover:border-[#60e1c1]/30 hover:bg-white/[0.05]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#60e1c1]/15 text-[#60e1c1]">
                      <Icon size={20} />
                    </div>
                    <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold text-emerald-200">
                      {item.badge}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-white/65">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* PAYMENTS & REQUIREMENTS */}
        <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-6 md:p-8">
            <div className="flex items-center gap-3">
              <BadgeCheck size={22} className="text-[#60e1c1]" />
              <h2 className="text-xl font-bold text-white md:text-2xl">
                Monetization Requirements
              </h2>
            </div>
            <p className="mt-2 text-sm text-white/60">
              Meet these studio standards so your release clears review fast and
              qualifies for sales and ad sponsorships.
            </p>
            <div className="mt-6 space-y-4">
              {REQUIREMENTS.map((req) => (
                <div
                  key={req.title}
                  className="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/25 p-4"
                >
                  <CheckCircle2
                    size={18}
                    className="mt-0.5 shrink-0 text-[#60e1c1]"
                  />
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {req.title}
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-white/60">
                      {req.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-[28px] border border-[#60e1c1]/20 bg-gradient-to-b from-[#60e1c1]/10 to-black/30 p-6">
              <h2 className="text-lg font-bold text-white">
                Accepted Payment Methods
              </h2>
              <p className="mt-2 text-xs leading-6 text-white/65">
                Listeners can purchase your high-quality releases securely with
                familiar local and international methods:
              </p>
              <div className="mt-4 space-y-3">
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/30 p-3.5">
                  <Smartphone size={20} className="text-[#60e1c1]" />
                  <div>
                    <div className="text-sm font-semibold text-white">
                      Mobile Money
                    </div>
                    <div className="text-xs text-white/55">
                      MTN MoMo, Airtel Money &amp; Zamtel Kwacha (expanding across Africa)
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/30 p-3.5">
                  <CreditCard size={20} className="text-sky-300" />
                  <div>
                    <div className="text-sm font-semibold text-white">
                      Visa &amp; Mastercard
                    </div>
                    <div className="text-xs text-white/55">
                      Local and diaspora debit/credit cards worldwide
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-6">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <ShieldCheck size={18} className="text-[#60e1c1]" />
                Copyright &amp; Fair Play
              </div>
              <p className="mt-2 text-xs leading-6 text-white/60">
                Every release is checked for audio authenticity and duplicate
                recordings. Artificial bot plays or unauthorized uploads are
                held and excluded from monetization.
              </p>
              <Link
                href="/copyright"
                className="mt-3 inline-block text-xs font-semibold text-[#60e1c1] hover:underline"
              >
                Read Copyright &amp; DMCA Policy &rarr;
              </Link>
            </div>
          </div>
        </section>

        {/* 4 STEPS */}
        <section className="space-y-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#60e1c1]">
              Getting Started
            </span>
            <h2 className="mt-1 text-2xl font-bold text-white md:text-3xl">
              4 steps from studio to earnings
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((item) => (
              <div
                key={item.step}
                className="flex flex-col justify-between rounded-[24px] border border-white/10 bg-white/[0.03] p-5"
              >
                <div>
                  <span className="text-2xl font-black text-[#60e1c1]/70">
                    {item.step}
                  </span>
                  <h3 className="mt-3 text-base font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-6 text-white/60">
                    {item.text}
                  </p>
                </div>
                <Link
                  href={item.href}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#60e1c1] hover:underline"
                >
                  <Music2 size={14} />
                  {item.cta} &rarr;
                </Link>
              </div>
            ))}
          </div>
        </section>
      </div>
    </SiteShell>
  );
}
