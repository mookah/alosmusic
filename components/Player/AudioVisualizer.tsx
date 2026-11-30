"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { guess } from "web-audio-beat-detector";

export default function AudioVisualizer({ audio: audioElement, audioRef, src, songId }: { audio?: HTMLAudioElement | null; audioRef?: RefObject<HTMLAudioElement | null>; src: string; songId?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    const audio = audioElement || audioRef?.current;
    if (!audio || !src) return;
    setStatus("loading");
    const controller = new AbortController();
    let context: AudioContext | undefined;
    let source: AudioBufferSourceNode | undefined;
    let frame = 0;
    let buffer: AudioBuffer;
    let analyser: AnalyserNode;
    let startedAt = 0;
    let offset = 0;
    const tempos = new Map<number, { bpm: number; offset: number }>();
    const requestedTempos = new Set<number>();
    const detectTempo = (position: number) => {
      const start = Math.min(Math.floor(position / 30) * 30, Math.max(0, buffer.duration - 30));
      if (!requestedTempos.has(start)) {
        requestedTempos.add(start);
        // Analyse short sections so tempo changes can follow the current passage.
        void guess(buffer, start, Math.min(45, buffer.duration - start), { minTempo: 60, maxTempo: 200 })
          .then((beat) => {
            if (!controller.signal.aborted && Number.isFinite(beat.bpm) && beat.bpm > 0 && Number.isFinite(beat.offset)) {
              tempos.set(start, { bpm: beat.bpm, offset: start + beat.offset });
            }
          })
          .catch(() => {});
      }
      return tempos.get(start);
    };
    const stop = () => {
      source?.stop();
      source?.disconnect();
      source = undefined;
    };
    const sync = () => {
      stop();
      if (!context || !buffer || audio.paused || audio.seeking || audio.ended || audio.readyState < 3) return;
      offset = audio.currentTime;
      if (offset >= buffer.duration) return;
      void context.resume().catch(() => {});
      source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = audio.playbackRate;
      source.connect(analyser);
      startedAt = context.currentTime;
      source.start(0, offset);
    };
    async function load() {
      try {
        context = new AudioContext();
        void context.resume().catch(() => {});
        const read = async (url: string) => {
          const response = await fetch(url, { signal: controller.signal });
          if (!response.ok || Number(response.headers.get("content-length")) > 40_000_000) throw new Error();
          const bytes = await response.arrayBuffer();
          if (bytes.byteLength > 40_000_000) throw new Error();
          return bytes;
        };
        let bytes: ArrayBuffer;
        try {
          bytes = await read(src);
        } catch (error) {
          if (controller.signal.aborted || !songId) throw error;
          bytes = await read(`/api/spectrum-audio?song=${encodeURIComponent(songId)}`);
        }
        if (controller.signal.aborted) return;
        if (bytes.byteLength > 40_000_000) throw new Error();
        buffer = await context.decodeAudioData(bytes);
        if (controller.signal.aborted) return;
        analyser = context.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.65;
        // Analyse a synchronized, silent copy so CORS cannot silence the main player.
        const silent = context.createGain();
        silent.gain.value = 0;
        analyser.connect(silent);
        silent.connect(context.destination);
        const bins = new Uint8Array(analyser.frequencyBinCount);
        const levels = new Float32Array(64);
        setStatus("live");
        sync();
        const draw = () => {
          if (controller.signal.aborted) return;
          if (source && context!.state === "running" && Math.abs(offset + (context!.currentTime - startedAt) * audio!.playbackRate - audio!.currentTime) > 0.12) sync();
          analyser.getByteFrequencyData(bins);
          const tempo = detectTempo(audio!.currentTime);
          const flowing = Boolean(source && context!.state === "running" && !audio!.paused && !audio!.seeking && !audio!.ended && audio!.readyState >= 3);
          const phase = tempo ? (((audio!.currentTime - tempo.offset) * tempo.bpm / 60) % 1 + 1) % 1 : 0;
          const pulse = flowing && tempo ? Math.exp(-phase * 12) : 0;
          const canvas = canvasRef.current;
          const ctx = canvas?.getContext("2d");
          if (canvas && ctx) {
            const { width, height } = canvas.getBoundingClientRect();
            const ratio = Math.min(window.devicePixelRatio || 1, 2);
            if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
              canvas.width = Math.round(width * ratio);
              canvas.height = Math.round(height * ratio);
            }
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            ctx.clearRect(0, 0, width, height);
            const barWidth = Math.min(12, width / levels.length * 0.7);
            const baseline = height - barWidth / 2 - 2;
            const gradient = ctx.createLinearGradient(0, baseline, 0, 2);
            gradient.addColorStop(0, "#60e1c1");
            gradient.addColorStop(0.55, "#38bdf8");
            gradient.addColorStop(1, "#f5d0fe");
            ctx.lineCap = "round";
            ctx.lineWidth = barWidth;
            ctx.strokeStyle = gradient;
            ctx.shadowColor = flowing ? "rgba(96, 225, 193, 0.45)" : "transparent";
            ctx.shadowBlur = flowing ? 8 + pulse * 8 : 0;
            ctx.globalAlpha = 0.85 + pulse * 0.15;
            for (let i = 0; i < levels.length; i++) {
              const frequency = 30 * Math.pow(16000 / 30, i / (levels.length - 1));
              const bin = Math.min(bins.length - 1, Math.round(frequency * analyser.fftSize / context!.sampleRate));
              const energy = flowing ? bins[bin] / 255 : 0;
              const target = energy * energy;
              const smoothing = target > levels[i] ? 0.55 : 0.3;
              levels[i] += (target - levels[i]) * smoothing;
              const x = (i + 0.5) * width / levels.length;
              const amplitude = Math.min(1, levels[i] * (1 + pulse * 0.35)) * Math.max(0, height - barWidth - 4);
              ctx.beginPath();
              ctx.moveTo(x, baseline);
              ctx.lineTo(x, baseline - Math.max(0.01, amplitude));
              ctx.stroke();
            }
            ctx.shadowBlur = 0;
          }
          frame = requestAnimationFrame(draw);
        };
        draw();
      } catch {
        if (!controller.signal.aborted) setStatus("fallback");
      }
    }
    const events = ["playing", "pause", "seeking", "seeked", "ratechange", "ended", "waiting"];
    events.forEach((event) => audio.addEventListener(event, sync));
    const resume = () => { void context?.resume().then(sync).catch(() => {}); };
    window.addEventListener("pointerdown", resume);
    sync();
    void load();
    return () => {
      controller.abort();
      cancelAnimationFrame(frame);
      events.forEach((event) => audio.removeEventListener(event, sync));
      window.removeEventListener("pointerdown", resume);
      stop();
      void context?.close();
    };
  }, [audioElement, audioRef, src, songId]);

  return (
    <div className={`audio-visualizer ${status !== "live" ? "audio-visualizer-fallback" : ""}`}>
      <canvas ref={canvasRef} role="img" aria-label="Live song frequency spectrum with tempo-synchronized beat pulse" />
      {status !== "live" && (
        <div className="spectrum-fallback" role="img" aria-label={status === "loading" ? "Audio spectrum loading" : "Audio spectrum unavailable"}>
          {Array.from({ length: 64 }, (_, index) => (
            <i key={index} />
          ))}
        </div>
      )}
    </div>
  );
}
