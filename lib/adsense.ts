export function validPublisherId(value: string | undefined) {
  return /^ca-pub-\d{16}$/.test(value || "") ? value! : "";
}

export const adsensePublisherId = validPublisherId(
  process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER_ID,
);
export const adsenseDisplaySlot = /^\d{10}$/.test(
  process.env.NEXT_PUBLIC_ADSENSE_DISPLAY_SLOT || "",
)
  ? process.env.NEXT_PUBLIC_ADSENSE_DISPLAY_SLOT!
  : "";

export function adsTxtRecord(publisherId: string) {
  const valid = validPublisherId(publisherId);
  return valid ? `google.com, ${valid.slice(3)}, DIRECT, f08c47fec0942fa0\n` : "";
}
