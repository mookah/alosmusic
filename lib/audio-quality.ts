import { parseBlob } from "music-metadata";
export async function inspectAudio(file: File, master = false) {
  if (file.size <= 0 || file.size > (master ? 200 : 100) * 1024 * 1024)
    throw new Error(
      master
        ? "Master files must be under 200 MB"
        : "Streaming files must be under 100 MB",
    );
  const { format } = await parseBlob(file, {
    duration: true,
    skipCovers: true,
  });
  if (
    !format.duration ||
    format.duration < 20 ||
    !format.sampleRate ||
    format.sampleRate < 44100
  )
    throw new Error(
      "Audio must be at least 20 seconds long and 44.1 kHz or higher",
    );
  const container = (format.container || "").toLowerCase();
  if (
    master &&
    (!(
      container.includes("wave") ||
      container.includes("wav") ||
      container.includes("flac")
    ) ||
      format.lossless !== true ||
      (format.bitsPerSample || 0) < 16)
  )
    throw new Error(
      "Premium masters must be genuine lossless WAV or FLAC, 16-bit / 44.1 kHz or better",
    );
  if (
    !master &&
    (!container.includes("mpeg") || (format.bitrate || 0) < 128000)
  )
    throw new Error("Streaming audio must be MP3 at 128 kbps or higher");
  return {
    durationSeconds: format.duration,
    sampleRate: format.sampleRate,
    bitsPerSample: format.bitsPerSample || 0,
    bitrate: Math.round(format.bitrate || 0),
    channels: format.numberOfChannels || 0,
    lossless: Boolean(format.lossless),
    container: format.container || "",
    label: master
      ? `${format.bitsPerSample}-bit / ${format.sampleRate / 1000} kHz ${container.includes("flac") ? "FLAC" : "WAV"}`
      : `${Math.round((format.bitrate || 0) / 1000)} kbps MP3`,
  };
}
