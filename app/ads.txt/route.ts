import { adsensePublisherId, adsTxtRecord } from "@/lib/adsense";

export function GET() {
  const record = adsTxtRecord(adsensePublisherId);
  return new Response(record || "AdSense is not configured.\n", {
    status: record ? 200 : 404,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
