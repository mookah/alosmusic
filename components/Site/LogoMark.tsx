"use client";

import Link from "next/link";

export default function LogoMark({
  href,
  size = 48,
  variant = "active",
}: {
  href?: string;
  size?: number;
  variant?: "calm" | "active" | "equalizer";
}) {
  const isEqualizer = variant === "equalizer";
  const isActive = variant === "active";

  const logo = (
    <div
      className="relative flex shrink-0 items-center justify-center rounded-2xl"
      style={{ width: size, height: size }}
    >
      <div
        className={`absolute inset-0 rounded-2xl ${
          isEqualizer
            ? "animate-pulse bg-[#60e1c1]/25 blur-lg"
            : isActive
              ? "bg-[#60e1c1]/15 blur-md"
              : "bg-white/5"
        }`}
      />

      <div
        className={`relative z-10 flex items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-black/80 p-1 backdrop-blur ${
          isEqualizer ? "shadow-[0_0_26px_rgba(96,225,193,0.28)]" : ""
        }`}
        style={{ width: size, height: size }}
      >
        <img
          src="/logo.png"
          alt="ALOSMUSIC"
          className={`h-full w-full object-contain ${
            isActive ? "animate-logo-glow" : ""
          }`}
        />
      </div>
    </div>
  );

  if (href) {
    return <Link href={href}>{logo}</Link>;
  }

  return logo;
}
