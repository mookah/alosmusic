/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

function harness({ fail = false, directFail = false, songId, tempo = null, tempoFail = false } = {}) {
  const events = new Map();
  const windowEvents = new Map();
  const nodes = [];
  const points = [];
  const statuses = [];
  const requests = [];
  const tempoRequests = [];
  let cleanup;
  let frame;
  let closed = false;
  let energy = 200;
  const audio = {
    currentTime: 12, paused: false, seeking: false, ended: false, readyState: 4, playbackRate: 1,
    addEventListener: (event, fn) => events.set(event, fn),
    removeEventListener: (event) => events.delete(event),
  };
  const context = {
    state: "running", currentTime: 0, sampleRate: 48000,
    decodeAudioData: async () => ({ duration: 180 }),
    resume: async () => {},
    close: async () => { closed = true; },
    createGain: () => ({ gain: { value: 1 }, connect() {} }),
    createAnalyser: () => ({ frequencyBinCount: 1024, connect() {}, getByteFrequencyData: (bins) => bins.fill(energy) }),
    createBufferSource: () => {
      const node = { playbackRate: { value: 1 }, connect() {}, disconnect() {}, stop() { this.stopped = true; }, start(_when, offset) { this.offset = offset; } };
      nodes.push(node);
      return node;
    },
  };
  const ctx = {
    setTransform() {}, clearRect() { points.length = 0; }, beginPath() {}, moveTo() {},
    lineTo: (x, y) => points.push([x, y]), closePath() {}, fill() {}, stroke() {},
    createLinearGradient: () => ({ addColorStop() {} }),
  };
  const canvas = { width: 0, height: 0, getBoundingClientRect: () => ({ width: 600, height: 140 }), getContext: () => ctx };
  const code = ts.transpileModule(fs.readFileSync("components/Player/AudioVisualizer.tsx", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports,
    require: (name) => name === "react" ? {
      useRef: () => ({ current: canvas }),
      useState: () => ["", (value) => statuses.push(value)],
      useEffect: (effect) => { cleanup = effect(); },
    } : name === "web-audio-beat-detector" ? {
      guess: async (_buffer, start, duration) => {
        tempoRequests.push({ start, duration });
        if (tempoFail || !tempo) throw new Error("No tempo detected");
        return tempo;
      },
    } : { jsx() {}, jsxs() {} },
    AudioContext: function () { return context; },
    AbortController,
    fetch: async (url) => {
      requests.push(url);
      if (directFail && url === "/test.mp3") throw new TypeError("Failed to fetch");
      return { ok: !fail, headers: { get: () => "1000" }, arrayBuffer: async () => new ArrayBuffer(1000) };
    },
    requestAnimationFrame: (fn) => { frame = fn; return 1; },
    cancelAnimationFrame: () => { frame = undefined; },
    window: { devicePixelRatio: 1, addEventListener: (event, fn) => windowEvents.set(event, fn), removeEventListener: (event) => windowEvents.delete(event) },
  });
  exports.default({ audio, src: "/test.mp3", songId });
  return { audio, nodes, points, statuses, requests, tempoRequests, context, events, windowEvents, tick: () => frame?.(), energy: (value) => { energy = value; }, cleanup: () => cleanup(), closed: () => closed };
}
const flush = () => new Promise((resolve) => setImmediate(resolve));

test("spectrum follows the player's offset, seeks, pauses, buffering, and speed", async () => {
  const h = harness();
  await flush();
  assert.equal(h.nodes[0].offset, 12);
  h.audio.currentTime = 46;
  h.events.get("seeked")();
  assert.equal(h.nodes[0].stopped, true);
  assert.equal(h.nodes.at(-1).offset, 46);
  h.audio.playbackRate = 1.5;
  h.events.get("ratechange")();
  assert.equal(h.nodes.at(-1).playbackRate.value, 1.5);
  h.audio.paused = true;
  h.events.get("pause")();
  assert.equal(h.nodes.at(-1).stopped, true);
  const count = h.nodes.length;
  h.audio.paused = false;
  h.audio.readyState = 2;
  h.events.get("waiting")();
  assert.equal(h.nodes.length, count);
  h.audio.readyState = 4;
  h.events.get("playing")();
  assert.equal(h.nodes.length, count + 1);
  h.cleanup();
  assert.equal(h.events.size, 0);
  assert.equal(h.windowEvents.size, 0);
  assert.equal(h.closed(), true);
});

test("frequency energy raises rounded bars and silence settles to baseline", async () => {
  const h = harness();
  await flush();
  const baseline = 140 - (600 / 64 * 0.7) / 2 - 2;
  assert.ok(h.points.some(([, y]) => y < baseline - 10));
  assert.equal(h.points.length, 64);
  assert.ok(h.points.every(([, y]) => y <= baseline));
  h.energy(0);
  for (let i = 0; i < 30; i++) h.tick();
  assert.ok(h.points.every(([, y]) => Math.abs(y - baseline) < 0.02));
  h.cleanup();
});

test("unavailable analysis falls back without changing audible playback", async () => {
  const h = harness({ fail: true });
  await flush();
  assert.equal(h.statuses.at(-1), "fallback");
  assert.equal(h.audio.paused, false);
  assert.equal(h.audio.currentTime, 12);
  assert.equal(h.nodes.length, 0);
  h.cleanup();
});

test("blocked direct audio reads use the same-site song source for real analysis", async () => {
  const h = harness({ directFail: true, songId: "song-1" });
  await flush();
  assert.deepEqual(h.requests, ["/test.mp3", "/api/spectrum-audio?song=song-1"]);
  assert.equal(h.statuses.at(-1), "live");
  assert.equal(h.nodes[0].offset, h.audio.currentTime);
  assert.equal(h.audio.paused, false);
  h.cleanup();
});

test("paused audio settles the bars even when the analyser still has energy", async () => {
  const h = harness();
  await flush();
  h.audio.paused = true;
  h.events.get("pause")();
  for (let i = 0; i < 30; i++) h.tick();
  const baseline = 140 - (600 / 64 * 0.7) / 2 - 2;
  assert.ok(h.points.every(([, y]) => Math.abs(y - baseline) < 0.02));
  h.cleanup();
});

test("detected tempo accents actual frequency bars at beat offsets and tracks seeks", async () => {
  const h = harness({ tempo: { bpm: 120, offset: 0.1 } });
  await flush();
  h.audio.currentTime = 12.35;
  for (let i = 0; i < 30; i++) h.tick();
  const offBeat = h.points[0][1];
  h.audio.currentTime = 12.1;
  h.tick();
  assert.ok(h.points[0][1] < offBeat - 10, "Bars rise further on the detected beat");
  h.audio.playbackRate = 2;
  h.events.get("ratechange")();
  h.tick();
  assert.ok(h.points[0][1] < offBeat - 10, "Beat phase uses song time, including at double speed");
  h.audio.currentTime = 46;
  h.events.get("seeked")();
  h.tick();
  await flush();
  assert.deepEqual(h.tempoRequests.map((request) => request.start), [0, 30]);
  h.energy(0);
  for (let i = 0; i < 30; i++) h.tick();
  const baseline = 140 - (600 / 64 * 0.7) / 2 - 2;
  assert.ok(h.points.every(([, y]) => Math.abs(y - baseline) < 0.02), "Tempo never generates bars during silence");
  h.cleanup();
});

test("tempo detection failure keeps the live frequency spectrum working", async () => {
  const h = harness({ tempoFail: true });
  await flush();
  assert.equal(h.statuses.at(-1), "live");
  assert.ok(h.points.some(([, y]) => y < 100));
  h.cleanup();
});
