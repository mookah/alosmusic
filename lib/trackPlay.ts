import { auth } from "@/lib/firebase-client";
async function send(body: Record<string, unknown>) {
  const user = auth.currentUser;
  const token = user ? await user.getIdToken() : "";
  const response = await fetch("/api/track-play", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Listen tracking unavailable");
  return response.json();
}
export function beginPlay(
  songId: string,
): Promise<{ sessionId: string; thresholdSeconds: number }> {
  return send({ action: "start", songId });
}
export function trackPlay(
  songId: string,
  sessionId?: string,
  listenedSeconds = 0,
): Promise<{ counted: boolean; plays?: number; reason?: string }> {
  if (!sessionId)
    return Promise.resolve({ counted: false, reason: "missing-session" });
  return send({ action: "complete", songId, sessionId, listenedSeconds });
}
