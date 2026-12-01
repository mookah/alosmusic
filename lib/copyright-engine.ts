import { createHash, createHmac } from "node:crypto";

export type InternalCopyrightMatch = {
  songId: string;
  title: string;
  artist: string;
  reason: "exact_hash" | "acoustic_duplicate" | "title_artist_duplicate";
  similarity: number;
};

export type ExternalCopyrightMatch = {
  provider: "acrcloud" | "audd";
  title: string;
  artist: string;
  album?: string;
  label?: string;
  isrc?: string;
  score: number;
};

export type CopyrightScanResult = {
  verdict: "clear" | "review" | "blocked";
  confidence: number;
  provider: "internal" | "acrcloud" | "audd";
  audioHash: string;
  acousticSignature: number[];
  internalMatches: InternalCopyrightMatch[];
  externalMatch: ExternalCopyrightMatch | null;
  summary: string;
  scannedAt: string;
};

export type CatalogSongForScan = {
  id: string;
  title?: string;
  artist?: string;
  approved?: boolean;
  audioHash?: string;
  acousticSignature?: number[];
  audioQuality?: { durationSeconds?: number };
};

export function normalizeText(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\b(the|and|ft|feat|featuring|official|audio|remix|live|version)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenSimilarity(a: string, b: string) {
  const tokensA = new Set(normalizeText(a).split(" ").filter(Boolean));
  const tokensB = new Set(normalizeText(b).split(" ").filter(Boolean));
  if (!tokensA.size || !tokensB.size) return 0;
  let intersection = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) intersection += 1;
  }
  const union = new Set([...tokensA, ...tokensB]).size;
  return union ? intersection / union : 0;
}

/**
 * Computes a lightweight 32-band byte-energy envelope over the core audio body
 * (skipping leading/trailing metadata tags) to help flag duplicate recordings.
 */
export function computeAcousticSignature(bytes: Uint8Array): number[] {
  const bands = 32;
  if (!bytes || bytes.length < 4096) {
    return Array.from({ length: bands }, () => 0);
  }
  // Skip first 5% (ID3/header metadata) and last 5% (ID3v1/trailing silence)
  const start = Math.floor(bytes.length * 0.05);
  const end = Math.floor(bytes.length * 0.95);
  const span = Math.max(bands, end - start);
  const chunk = Math.floor(span / bands);
  const raw: number[] = [];

  for (let i = 0; i < bands; i++) {
    const segStart = start + i * chunk;
    const segEnd = Math.min(end, segStart + chunk);
    const step = Math.max(1, Math.floor((segEnd - segStart) / 256));
    let sum = 0;
    let count = 0;
    for (let pos = segStart; pos < segEnd; pos += step) {
      const centered = Math.abs(bytes[pos] - 128);
      sum += centered * centered;
      count += 1;
    }
    raw.push(count ? Math.sqrt(sum / count) : 0);
  }

  const max = Math.max(1, ...raw);
  return raw.map((v) => Math.round((v / max) * 1000) / 1000);
}

export function signatureCosineSimilarity(a: number[], b: number[]) {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom ? dot / denom : 0;
}

function extractAudioSlice(bytes: Buffer, maxBytes = 262144): Buffer {
  if (bytes.length <= maxBytes) return bytes;
  // Take slice from ~25% into the song (usually chorus/main instrumentation)
  const offset = Math.floor(bytes.length * 0.25);
  return bytes.subarray(offset, Math.min(bytes.length, offset + maxBytes));
}

async function identifyWithACRCloud(
  bytes: Buffer,
): Promise<ExternalCopyrightMatch | null> {
  const host = process.env.ACRCLOUD_HOST;
  const accessKey = process.env.ACRCLOUD_ACCESS_KEY;
  const accessSecret = process.env.ACRCLOUD_ACCESS_SECRET;
  if (!host || !accessKey || !accessSecret) return null;

  const sample = extractAudioSlice(bytes, 300_000);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const stringToSign = [
    "POST",
    "/v1/identify",
    accessKey,
    "audio",
    "1",
    timestamp,
  ].join("\n");
  const signature = createHmac("sha1", accessSecret)
    .update(stringToSign)
    .digest("base64");

  const form = new FormData();
  form.append(
    "sample",
    new Blob([new Uint8Array(sample)], { type: "audio/mpeg" }),
    "sample.mp3",
  );
  form.append("access_key", accessKey);
  form.append("data_type", "audio");
  form.append("signature_version", "1");
  form.append("signature", signature);
  form.append("sample_bytes", String(sample.length));
  form.append("timestamp", timestamp);

  const response = await fetch(`https://${host}/v1/identify`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) return null;
  const data = await response.json();
  const top = data?.metadata?.music?.[0];
  if (!top) return null;

  return {
    provider: "acrcloud",
    title: String(top.title || "Unknown"),
    artist: Array.isArray(top.artists)
      ? top.artists.map((a: { name?: string }) => a.name).filter(Boolean).join(", ")
      : "Unknown Artist",
    album: top.album?.name ? String(top.album.name) : undefined,
    label: top.label ? String(top.label) : undefined,
    isrc: top.external_ids?.isrc ? String(top.external_ids.isrc) : undefined,
    score: Number(top.score || 85),
  };
}

async function identifyWithAudD(
  bytes: Buffer,
): Promise<ExternalCopyrightMatch | null> {
  const token = process.env.AUDD_API_TOKEN;
  if (!token) return null;

  const sample = extractAudioSlice(bytes, 300_000);
  const form = new FormData();
  form.append("api_token", token);
  form.append(
    "file",
    new Blob([new Uint8Array(sample)], { type: "audio/mpeg" }),
    "sample.mp3",
  );

  const response = await fetch("https://api.audd.io/", {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) return null;
  const data = await response.json();
  const match = data?.result;
  if (!match?.title) return null;

  return {
    provider: "audd",
    title: String(match.title),
    artist: String(match.artist || "Unknown Artist"),
    album: match.album ? String(match.album) : undefined,
    label: match.label ? String(match.label) : undefined,
    isrc: match.isrc ? String(match.isrc) : undefined,
    score: 90,
  };
}

export async function runCopyrightScan(params: {
  songId: string;
  title: string;
  artist: string;
  durationSeconds?: number;
  bytes: Buffer;
  audioHash?: string;
  existingSongs: CatalogSongForScan[];
}): Promise<CopyrightScanResult> {
  const audioHash =
    params.audioHash ||
    createHash("sha256").update(params.bytes).digest("hex");
  const acousticSignature = computeAcousticSignature(params.bytes);
  const internalMatches: InternalCopyrightMatch[] = [];

  for (const other of params.existingSongs) {
    if (other.id === params.songId) continue;

    if (other.audioHash && other.audioHash === audioHash) {
      internalMatches.push({
        songId: other.id,
        title: other.title || "Untitled",
        artist: other.artist || "Unknown",
        reason: "exact_hash",
        similarity: 100,
      });
      continue;
    }

    const otherDuration = other.audioQuality?.durationSeconds;
    const durationClose =
      !params.durationSeconds ||
      !otherDuration ||
      Math.abs(params.durationSeconds - otherDuration) <= 4;

    if (
      durationClose &&
      Array.isArray(other.acousticSignature) &&
      other.acousticSignature.length === acousticSignature.length
    ) {
      const sim = signatureCosineSimilarity(
        acousticSignature,
        other.acousticSignature,
      );
      if (sim >= 0.992) {
        internalMatches.push({
          songId: other.id,
          title: other.title || "Untitled",
          artist: other.artist || "Unknown",
          reason: "acoustic_duplicate",
          similarity: Math.round(sim * 100),
        });
        continue;
      }
    }

    const titleSim = tokenSimilarity(params.title, other.title || "");
    const artistSim = tokenSimilarity(params.artist, other.artist || "");
    if (titleSim >= 0.8 && artistSim >= 0.6) {
      internalMatches.push({
        songId: other.id,
        title: other.title || "Untitled",
        artist: other.artist || "Unknown",
        reason: "title_artist_duplicate",
        similarity: Math.round(((titleSim + artistSim) / 2) * 100),
      });
    }
  }

  let externalMatch: ExternalCopyrightMatch | null = null;
  let provider: "internal" | "acrcloud" | "audd" = "internal";

  try {
    if (
      process.env.ACRCLOUD_HOST &&
      process.env.ACRCLOUD_ACCESS_KEY &&
      process.env.ACRCLOUD_ACCESS_SECRET
    ) {
      provider = "acrcloud";
      externalMatch = await identifyWithACRCloud(params.bytes);
    } else if (process.env.AUDD_API_TOKEN) {
      provider = "audd";
      externalMatch = await identifyWithAudD(params.bytes);
    }
  } catch {
    /* Non-fatal external lookup failure; internal checks still apply */
  }

  const hasExactDuplicate = internalMatches.some(
    (m) => m.reason === "exact_hash",
  );
  const externalIsDifferentArtist =
    externalMatch &&
    tokenSimilarity(params.artist, externalMatch.artist) < 0.5 &&
    externalMatch.score >= 80;

  let verdict: "clear" | "review" | "blocked" = "clear";
  let confidence = 0;
  let summary = "No duplicate or copyright conflict detected.";

  if (hasExactDuplicate || externalIsDifferentArtist) {
    verdict = "blocked";
    confidence = hasExactDuplicate ? 100 : externalMatch?.score || 90;
    summary = hasExactDuplicate
      ? `Exact duplicate recording found (${internalMatches[0].title} by ${internalMatches[0].artist}).`
      : `External copyright match: "${externalMatch!.title}" by ${externalMatch!.artist}${externalMatch!.label ? ` (${externalMatch!.label})` : ""}.`;
  } else if (internalMatches.length > 0 || externalMatch) {
    verdict = "review";
    confidence = Math.max(
      externalMatch?.score || 0,
      ...internalMatches.map((m) => m.similarity),
    );
    summary = externalMatch
      ? `Catalog match detected ("${externalMatch.title}" by ${externalMatch.artist}). Verify artist license/ISRC before approval.`
      : `Potential duplicate release found (${internalMatches[0].title} by ${internalMatches[0].artist}, ${internalMatches[0].similarity}% match).`;
  }

  return {
    verdict,
    confidence,
    provider,
    audioHash,
    acousticSignature,
    internalMatches: internalMatches.slice(0, 5),
    externalMatch,
    summary,
    scannedAt: new Date().toISOString(),
  };
}
