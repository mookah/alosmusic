"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import {
  CreditCard,
  Download,
  Loader2,
  Smartphone,
  ShoppingBag,
  X,
} from "lucide-react";
import { auth } from "@/lib/firebase-client";
import type { MusicTrack } from "@/lib/music-library";
type Offer = {
  available: boolean;
  paymentsReady: boolean;
  amountMinor: number;
  currency: string;
  quality: string;
  methods?: { id: string; label: string; subtitle: string; kind: string }[];
};
export default function SongCommerce({ song }: { song: MusicTrack }) {
  const [open, setOpen] = useState(false),
    [offer, setOffer] = useState<Offer | null>(null);
  const [method, setMethod] = useState("mobilemoneyzambia"),
    [busy, setBusy] = useState(false),
    [downloading, setDownloading] = useState(false),
    [downloadNotice, setDownloadNotice] = useState(""),
    [message, setMessage] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  const canDownload = Boolean(song.audioURL) && song.allowDownloads !== false;

  useEffect(() => {
    if (!downloadNotice) return;
    const timer = setTimeout(() => setDownloadNotice(""), 3200);
    return () => clearTimeout(timer);
  }, [downloadNotice]);

  async function handleDownload() {
    if (!song.audioURL) {
      setDownloadNotice("Audio is not available for download yet.");
      return;
    }
    if (song.allowDownloads === false) {
      setDownloadNotice(
        "Free downloads are off for this release. Tap Buy HQ to support the artist.",
      );
      return;
    }
    if (downloading) return;
    setDownloading(true);
    try {
      const response = await fetch(
        `/api/download?song=${encodeURIComponent(song.id)}&mode=url`,
      );
      const data = await response.json();
      if (!response.ok || !data.url) {
        throw new Error(data.error || "Download could not start.");
      }
      const link = document.createElement("a");
      link.href = data.url;
      link.download = data.filename || `${song.title || "song"}.mp3`;
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloadNotice(`Downloading "${song.title}"...`);
    } catch (err) {
      setDownloadNotice(
        err instanceof Error ? err.message : "Download temporarily unavailable.",
      );
    } finally {
      setDownloading(false);
    }
  }
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setOffer(null);
    setMessage("");
    void fetch(`/api/commerce?song=${encodeURIComponent(song.id)}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setOffer(data);
        if (Array.isArray(data.methods) && data.methods.length > 0) {
          setMethod(data.methods[0].id);
        }
      })
      .catch((error: Error) => {
        if (error.name !== "AbortError") setMessage(error.message);
      });
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopImmediatePropagation();
        setOpen(false);
      }
      if (event.key !== "Tab") return;
      const controls = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),a,input",
        ) || [],
      );
      const first = controls[0],
        last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", keyboard, true);
    return () => {
      controller.abort();
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", keyboard, true);
      before?.focus();
    };
  }, [open, song.id]);
  async function buy() {
    const user = auth.currentUser;
    if (!user) {
      setMessage("Sign in to keep this purchase in your library.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/commerce", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ songId: song.id, method }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (data.owned) {
        const download = await fetch(
          `/api/download?song=${encodeURIComponent(song.id)}&quality=master`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        const master = await download.json();
        if (!download.ok) throw new Error(master.error);
        window.location.assign(master.url);
      } else window.location.assign(data.url);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Checkout unavailable",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {downloadNotice &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="music-toast" role="status">
            {downloadNotice}
          </div>,
          document.body,
        )}
      <div className="song-commerce">
        <button
          type="button"
          className={`music-icon ${canDownload ? "" : "download-disabled"}`}
          title={
            canDownload
              ? `Download ${song.title}`
              : "Free downloads are not enabled by this artist"
          }
          aria-label={`Download ${song.title}`}
          aria-busy={downloading}
          onClick={() => void handleDownload()}
        >
          {downloading ? (
            <Loader2 size={16} className="animate-spin text-[#60e1c1]" />
          ) : (
            <Download size={17} />
          )}
        </button>
        <button
          className="song-buy"
          title={`Buy a high-quality edition of ${song.title}`}
          aria-label={`Buy HQ ${song.title}`}
          onClick={() => setOpen(true)}
        >
          <ShoppingBag size={14} />
          <span>Buy HQ</span>
        </button>
      </div>
      {open &&
        createPortal(
          <div
            className="purchase-overlay"
            onClick={(event) => {
              if (event.target === event.currentTarget) setOpen(false);
            }}
          >
            <div
              className="purchase-dialog"
              role="dialog"
              aria-modal="true"
              aria-label="Buy high-quality music"
              ref={dialogRef}
            >
              <header>
                <span className="music-eyebrow">SUPPORT THE ARTIST</span>
                <button
                  className="music-icon"
                  aria-label="Close purchase"
                  onClick={() => setOpen(false)}
                >
                  <X size={20} />
                </button>
              </header>
              <div className="purchase-song">
                <img src={song.coverURL || "/default-cover.jpg"} alt="" />
                <div>
                  <h2>{song.title}</h2>
                  <p>{song.artist}</p>
                </div>
              </div>
              <h3>Own the high-quality edition</h3>
              <p>{offer?.quality || "Artist-supplied lossless master"}</p>
              {offer?.available ? (
                <>
                  <div className="purchase-price">
                    {Intl.NumberFormat("en", {
                      style: "currency",
                      currency: offer.currency,
                    }).format(offer.amountMinor / 100)}
                  </div>
                  <fieldset className="payment-methods">
                    <legend>Payment method</legend>
                    {(offer.methods && offer.methods.length > 0
                      ? offer.methods
                      : [
                          {
                            id: "mobilemoneyzambia",
                            label: "Mobile money",
                            subtitle: "MTN, Airtel, Zamtel",
                            kind: "mobile_money",
                          },
                          {
                            id: "card",
                            label: "Debit / credit card",
                            subtitle: "Visa / Mastercard",
                            kind: "card",
                          },
                        ]
                    ).map((opt) => (
                      <label key={opt.id}>
                        <input
                          type="radio"
                          name={`payment-${song.id}`}
                          checked={method === opt.id}
                          onChange={() => setMethod(opt.id)}
                        />
                        {opt.kind === "mobile_money" ? (
                          <Smartphone size={21} />
                        ) : (
                          <CreditCard size={21} />
                        )}
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </fieldset>
                  {!offer.paymentsReady && (
                    <p className="purchase-notice">
                      Purchases are not open yet. Please check back soon.
                    </p>
                  )}
                  <button
                    className="music-primary"
                    disabled={busy || !offer.paymentsReady}
                    onClick={() => void buy()}
                  >
                    {busy
                      ? "Opening checkout..."
                      : "Continue to secure payment"}
                  </button>
                </>
              ) : (
                offer && (
                  <p className="purchase-notice">
                    The artist hasn&apos;t released a verified high-quality
                    edition of this song yet.
                  </p>
                )
              )}
              {!offer && !message && (
                <p role="status">Checking availability...</p>
              )}
              {message && (
                <p role="alert" className="purchase-notice">
                  {message}
                </p>
              )}
              {!auth.currentUser && (
                <Link href="/auth">Sign in to purchase</Link>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
