export const GOSPEL_GENRES = [
  "Gospel",
  "Worship",
  "Praise",
  "Afro Gospel",
  "Acoustic",
  "Choir",
];
export function publishable(song: {
  approved?: boolean;
  status?: string;
  contentCategory?: string;
  copyrightStatus?: string;
}) {
  const status = (song.status || "").toLowerCase();
  const publishedStatuses = ["approved", "published", "live", "active"];
  const blockedStatuses = ["rejected", "taken_down", "pending_review"];

  return (
    (song.approved === true ||
      publishedStatuses.includes(status) ||
      (song.approved === undefined && !status)) &&
    !blockedStatuses.includes(status) &&
    song.contentCategory !== "secular" &&
    song.copyrightStatus !== "disputed"
  );
}
export function playCount(song: { plays?: number; streams?: number }) {
  return Math.max(Number(song.plays) || 0, Number(song.streams) || 0);
}
