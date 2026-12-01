"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Share2,
  X,
} from "lucide-react";
import OptimizedCover from "@/components/OptimizedCover";
import type { MusicTrack } from "@/lib/music-library";

export default function ShareModal() {
  const [song, setSong] = useState<MusicTrack | null>(null);
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onShare = (event: Event) => {
      const detail = (event as CustomEvent<MusicTrack>).detail;
      if (detail?.id) {
        setCopied(false);
        setSong(detail);
      }
    };
    window.addEventListener("alos:share", onShare);
    return () => window.removeEventListener("alos:share", onShare);
  }, []);

  useEffect(() => {
    if (!song) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSong(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [song]);

  if (!song || typeof document === "undefined") return null;

  const url = `${window.location.origin}/song/${encodeURIComponent(song.id)}`;
  const shareText = `Listen to "${song.title}" by ${song.artist} on ALOSMusic`;
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(shareText);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={(event) => {
        if (event.target === event.currentTarget) setSong(null);
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Share ${song.title}`}
        className="w-full max-w-md overflow-hidden rounded-[26px] border border-white/15 bg-[#1b111c] p-6 text-white shadow-[0_32px_90px_rgba(0,0,0,0.75)]"
      >
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#60e1c1]">
            <Share2 size={14} />
            Share Release
          </div>
          <button
            type="button"
            onClick={() => setSong(null)}
            aria-label="Close share dialog"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/75 transition hover:bg-white/15 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 flex items-center gap-4 rounded-2xl border border-white/10 bg-black/30 p-3.5">
          <OptimizedCover
            src={song.coverURL}
            alt={song.title}
            width={68}
            height={68}
            sizes="68px"
            className="h-16 w-16 shrink-0 rounded-xl object-cover"
          />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-bold text-white">
              {song.title}
            </h3>
            <p className="truncate text-sm text-white/60">{song.artist}</p>
            <span className="mt-1 inline-block rounded-full bg-[#60e1c1]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#60e1c1]">
              {song.genre || "Gospel"}
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <a
            href={`https://wa.me/?text=${encodedText}%20${encodedUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 py-3 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-400/20"
          >
            <MessageCircle size={18} />
            WhatsApp
          </a>
          <a
            href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-sky-400/20 bg-sky-400/10 py-3 text-xs font-semibold text-sky-200 transition hover:bg-sky-400/20"
          >
            <ExternalLink size={18} />
            Facebook
          </a>
          <a
            href={`https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 py-3 text-xs font-semibold text-white/85 transition hover:bg-white/15"
          >
            <Share2 size={18} />
            X / Post
          </a>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/10 bg-black/40 p-2">
          <input
            type="text"
            readOnly
            value={url}
            aria-label="Song link"
            className="min-w-0 flex-1 bg-transparent px-2 text-xs text-white/75 outline-none"
          />
          <button
            type="button"
            onClick={() => void copyLink()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#60e1c1] px-3.5 py-2 text-xs font-bold text-[#081b15] transition hover:bg-[#80f0d5]"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-white/50">
          <Link
            href={`/song/${encodeURIComponent(song.id)}`}
            onClick={() => setSong(null)}
            className="text-[#60e1c1] hover:underline"
          >
            Open song &amp; lyrics page
          </Link>
          <span>Direct preview link</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
