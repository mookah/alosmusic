"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { adsenseDisplaySlot, adsensePublisherId } from "@/lib/adsense";

declare global {
  interface Window {
    adsbygoogle?: { push: (options: Record<string, never>) => unknown };
  }
}

const requested = new WeakSet<HTMLElement>();

function DisplayAd() {
  const adRef = useRef<HTMLModElement>(null);
  useEffect(() => {
    const element = adRef.current;
    if (!element) return;
    function requestAd() {
      if (!element.isConnected || element.getBoundingClientRect().width <= 0 || requested.has(element)) return;
      if (element.hasAttribute("data-adsbygoogle-status")) return;
      requested.add(element);
      try {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
      } catch (error) {
        console.warn("AdSense could not load this placement", error);
      }
    }
    const observer = new ResizeObserver(requestAd);
    observer.observe(element);
    requestAd();
    return () => observer.disconnect();
  }, []);

  return (
    <aside aria-label="Advertisement" className="adsense-placement">
      <span className="adsense-label">Advertisement</span>
      <ins
        ref={adRef}
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={adsensePublisherId}
        data-ad-slot={adsenseDisplaySlot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}

export default function AdSensePlacement() {
  const pathname = usePathname();
  if (!adsensePublisherId || !adsenseDisplaySlot) return null;
  return <DisplayAd key={pathname} />;
}
