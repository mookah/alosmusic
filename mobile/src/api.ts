import type { CatalogResponse } from "./types";

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL || "https://www.alosmusic.com"
).replace(/\/$/, "");

export function absoluteUrl(pathOrUrl?: string) {
  if (!pathOrUrl) return `${API_BASE_URL}/default-cover.jpg`;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${API_BASE_URL}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}

export async function fetchCatalog(params?: {
  genre?: string;
  q?: string;
  limit?: number;
}): Promise<CatalogResponse> {
  const query = new URLSearchParams();
  if (params?.genre && params.genre !== "All") query.set("genre", params.genre);
  if (params?.q) query.set("q", params.q);
  if (params?.limit) query.set("limit", String(params.limit));
  const suffix = query.toString() ? `?${query.toString()}` : "";
  const response = await fetch(`${API_BASE_URL}/api/catalog${suffix}`);
  if (!response.ok) throw new Error("Could not load ALOSMusic catalog");
  return response.json();
}

export async function startPlaySession(
  songId: string,
): Promise<{ sessionId: string; thresholdSeconds: number }> {
  const response = await fetch(`${API_BASE_URL}/api/track-play`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "start", songId }),
  });
  if (!response.ok) throw new Error("Session unavailable");
  return response.json();
}

export async function completePlaySession(
  songId: string,
  sessionId: string,
  listenedSeconds: number,
): Promise<{ counted: boolean; plays?: number }> {
  const response = await fetch(`${API_BASE_URL}/api/track-play`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "complete",
      songId,
      sessionId,
      listenedSeconds,
    }),
  });
  if (!response.ok) return { counted: false };
  return response.json();
}

export async function getDownloadUrl(songId: string): Promise<{
  url: string;
  filename: string;
}> {
  const response = await fetch(
    `${API_BASE_URL}/api/download?song=${encodeURIComponent(songId)}&mode=url`,
  );
  const data = await response.json();
  if (!response.ok || !data.url) {
    throw new Error(data.error || "Download unavailable");
  }
  return data;
}

export async function askAlosAi(message: string): Promise<{
  reply: string;
  actions?: { label: string; href: string }[];
}> {
  const response = await fetch(`${API_BASE_URL}/api/assistant`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, pathname: "/mobile-app" }),
  });
  if (!response.ok) throw new Error("ALOS AI is resting right now.");
  return response.json();
}
