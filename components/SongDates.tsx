import { formatSongDate, songDate, type SongDate } from "@/lib/song-dates";

type Dates = { createdAt?: SongDate; uploadedAt?: SongDate; publishedAt?: SongDate; releaseDate?: string };
export default function SongDates({ song, exact = false, details = false }: { song: Dates; exact?: boolean; details?: boolean }) {
  const uploaded = song.uploadedAt || song.createdAt;
  const rows = [
    { label: exact ? "Uploaded" : "Added", value: uploaded, exact },
    ...(details ? [
      { label: "Published", value: song.publishedAt, exact },
      { label: "Released", value: song.releaseDate, exact: false },
    ] : []),
  ].filter((row) => songDate(row.value));
  if (!rows.length) return null;
  return <span className="song-dates">{rows.map((row) => (
    <span key={row.label}>{row.label} <time dateTime={songDate(row.value)!.toISOString()}>{formatSongDate(row.value, row.exact)}</time>{row.exact ? " CAT" : ""}</span>
  ))}</span>;
}
