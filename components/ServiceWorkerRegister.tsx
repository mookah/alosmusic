"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function ServiceWorkerRegister() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const wasDismissed =
      localStorage.getItem("alos_install_dismissed") === "1";
    setDismissed(wasDismissed);

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () =>
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  if (!deferredPrompt || dismissed) return null;

  async function installApp() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
    }
  }

  return (
    <div className="fixed left-4 right-4 top-16 z-[60] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-[#60e1c1]/35 bg-[#1b111c]/95 px-4 py-3 text-xs text-white shadow-2xl backdrop-blur-xl md:left-auto md:right-6 md:top-20">
      <div className="flex items-center gap-3">
        <img
          src="/icon-192.png"
          alt="ALOSMusic app icon"
          className="h-9 w-9 rounded-xl object-contain"
        />
        <div>
          <div className="font-bold text-white">Install ALOSMusic App</div>
          <div className="text-[11px] text-white/60">
            Faster loading &amp; app-like streaming
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => void installApp()}
          className="inline-flex items-center gap-1 rounded-full bg-[#60e1c1] px-3 py-1.5 text-[11px] font-extrabold text-[#081b15]"
        >
          <Download size={12} />
          Install
        </button>
        <button
          type="button"
          aria-label="Dismiss install banner"
          onClick={() => {
            setDismissed(true);
            localStorage.setItem("alos_install_dismissed", "1");
          }}
          className="p-1 text-white/60 hover:text-white"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
