export type SongDate = string | Date | { seconds?: number; toDate?: () => Date } | null;

export function songDate(value?: SongDate): Date | null {
  if (value == null) return null;
  let date: Date;
  if (value instanceof Date) date = value;
  else if (typeof value === "string") date = new Date(value);
  else if (value.toDate) date = value.toDate();
  else if (typeof value.seconds === "number") date = new Date(value.seconds * 1000);
  else return null;
  return Number.isFinite(date.getTime()) ? date : null;
}

export function validReleaseDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = songDate(value);
  return Boolean(date && date.toISOString().slice(0, 10) === value);
}

export function formatSongDate(value?: SongDate, exact = false): string {
  const date = songDate(value);
  if (!date) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "short", year: "numeric",
    ...(exact ? { hour: "2-digit", minute: "2-digit" } as const : {}),
    timeZone: "Africa/Lusaka",
  }).format(date);
}
