declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function trackEvent(
  eventName: string,
  params: Record<string, unknown> = {},
) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }
  try {
    window.gtag("event", eventName, params);
  } catch {
    /* Non-fatal analytics call */
  }
}

export function trackPurchaseConversion(params: {
  transactionId: string;
  value: number;
  currency: string;
  itemType: "sale" | "tip";
}) {
  const adsId = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || "";
  const label = process.env.NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL || "";

  trackEvent("purchase", {
    transaction_id: params.transactionId,
    value: params.value,
    currency: params.currency,
    item_category: params.itemType,
  });

  if (adsId && label) {
    trackEvent("conversion", {
      send_to: `${adsId}/${label}`,
      value: params.value,
      currency: params.currency,
      transaction_id: params.transactionId,
    });
  }
}
