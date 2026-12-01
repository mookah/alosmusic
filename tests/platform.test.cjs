const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const crypto = require("node:crypto");

const Timestamp = {
  now: () => ({ toMillis: () => Date.now() }),
  fromMillis: (time) => ({ toMillis: () => time }),
};
function database(seed = {}) {
  const records = new Map(Object.entries(seed));
  let sequence = 0;
  const snap = (ref) => ({
    id: ref.id,
    exists: records.has(ref.path),
    data: () => records.get(ref.path),
    ref,
  });
  const write = (ref, data, merge = true) => {
    const current = merge ? { ...records.get(ref.path) } : {};
    for (const [key, value] of Object.entries(data))
      current[key] =
        value?.increment !== undefined
          ? (current[key] || 0) + value.increment
          : value;
    records.set(ref.path, current);
  };
  const collection = (path) => ({
    doc: (id = `session-${++sequence}`) => ({
      path: `${path}/${id}`,
      id,
      get: async function () {
        return snap(this);
      },
      set: async function (data, options) {
        write(this, data, Boolean(options?.merge));
      },
      update: async function (data) {
        write(this, data);
      },
      collection: function (child) {
        return collection(`${this.path}/${child}`);
      },
    }),
  });
  let lock = Promise.resolve();
  return {
    records,
    collection,
    runTransaction: (callback) => {
      const job = lock.then(async () => {
        const writes = [];
        const result = await callback({
          get: async (ref) => snap(ref),
          getAll: async (...refs) => refs.map(snap),
          set: (ref, data, options) =>
            writes.push(() => write(ref, data, Boolean(options?.merge))),
          update: (ref, data) => writes.push(() => write(ref, data)),
        });
        writes.forEach((write) => write());
        return result;
      });
      lock = job.catch(() => {});
      return job;
    },
  };
}
function load(file, dependencies = {}, globals = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  vm.runInNewContext(
    code,
    {
      module,
      exports: module.exports,
      require: (name) =>
        name in dependencies ? dependencies[name] : require(name),
      process: {
        env: {
          FIREBASE_PRIVATE_KEY: "test-secret",
          FLW_SECRET_KEY: "test-payment-key",
          AD_SETTLEMENT_SECRET: "test-ad-key",
        },
      },
      Date,
      Buffer,
      URL,
      console,
      AbortSignal,
      ...globals,
    },
    { filename: file },
  );
  return module.exports;
}
const policy = load("lib/content-policy.ts");
test("server credentials accept a single-line PEM private key", () => {
  const { privateKey: key } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = key.export({ type: "pkcs8", format: "pem" }).toString();
  for (const privateKey of [pem, pem.replace(/\n/g, ""), pem.replace(/\n/g, "\\n")]) {
    let received;
    const api = load("lib/server-services.ts", {
      "firebase-admin/app": {
        getApps: () => [],
        cert: (credentials) => { received = credentials; return credentials; },
        initializeApp: () => ({}),
      },
      "firebase-admin/auth": { getAuth: () => ({}) },
      "firebase-admin/firestore": { getFirestore: () => ({}) },
    }, { process: { env: { FIREBASE_PROJECT_ID: "test", FIREBASE_CLIENT_EMAIL: "test@example.com", FIREBASE_PRIVATE_KEY: privateKey } } });
    api.services();
    assert.equal(crypto.createPrivateKey(received.privateKey).asymmetricKeyType, "rsa");
  }
});
const response = {
  json: (body, init = {}) => ({
    body,
    status: init.status || 200,
    cookies: {
      values: {},
      set(name, value) {
        this.values[name] = value;
      },
    },
  }),
};
const admin = {
  Timestamp,
  FieldValue: { increment: (value) => ({ increment: value }) },
};
function request(body, cookie = "", headers = {}) {
  return {
    json: async () => body,
    text: async () => JSON.stringify(body),
    cookies: { get: () => (cookie ? { value: cookie } : undefined) },
    headers: { get: (key) => headers[key] || null },
  };
}

test("publication policy rejects pending, disputed and secular music", () => {
  assert.equal(policy.publishable({ approved: true }), true);
  assert.equal(
    policy.publishable({}),
    true,
    "Unflagged legacy published releases remain available during catalog audit",
  );
  for (const extra of [
    { approved: false },
    { status: "pending_review" },
    { copyrightStatus: "disputed" },
    { contentCategory: "secular" },
  ])
    assert.equal(policy.publishable({ approved: true, ...extra }), false);
  assert.equal(policy.playCount({ streams: 2, plays: 10 }), 10);
});
test("guest plays require elapsed listening time and atomically deduplicate concurrent completion", async () => {
  const db = database({
    "songs/song": { approved: true, plays: 9, streams: 3 },
  });
  const api = load("app/api/track-play/route.ts", {
    "next/server": { NextResponse: response },
    "firebase-admin/firestore": admin,
    "@/lib/server-services": {
      services: () => ({
        db,
        auth: { verifyIdToken: async () => ({ uid: "artist" }) },
      }),
    },
    "@/lib/content-policy": policy,
  });
  const start = await api.POST(request({ action: "start", songId: "song" }));
  const cookie = start.cookies.values.alos_listener;
  assert.ok(cookie);
  assert.equal(start.body.thresholdSeconds, 30);
  const payload = {
    action: "complete",
    songId: "song",
    sessionId: start.body.sessionId,
    listenedSeconds: 30,
  };
  const early = await api.POST(request(payload, cookie));
  assert.equal(early.body.counted, false);
  db.records.get(`listeningSessions/${payload.sessionId}`).startedAt =
    Timestamp.fromMillis(Date.now() - 31000);
  const results = await Promise.all([
    api.POST(request(payload, cookie)),
    api.POST(request(payload, cookie)),
  ]);
  assert.equal(results.filter((result) => result.body.counted).length, 1);
  assert.equal(db.records.get("songs/song").streams, 10);
  assert.equal(db.records.get("songs/song").plays, 10);
  assert.equal(
    db.records.get(`play_events/${payload.sessionId}`).songId,
    "song",
  );
  const second = await api.POST(
    request({ action: "start", songId: "song" }, cookie),
  );
  db.records.get(`listeningSessions/${second.body.sessionId}`).startedAt =
    Timestamp.fromMillis(Date.now() - 31000);
  assert.equal(
    (
      await api.POST(
        request({ ...payload, sessionId: second.body.sessionId }, cookie),
      )
    ).body.reason,
    "cooldown",
  );
  assert.equal(
    (await api.POST(request(payload, "tampered-cookie"))).body.counted,
    false,
  );
});
test("verified purchases reject mismatched amount/currency/email and credit exactly once", async () => {
  const db = database({
    "orders/alos_test": {
      uid: "buyer",
      songId: "song",
      artistId: "artist",
      email: "buyer@example.test",
      amountMinor: 2000,
      currency: "ZMW",
      artistShareBps: 8000,
      status: "pending",
    },
    "songs/song": { approved: true, premiumEnabled: true },
  });
  let payment = {
    status: "successful",
    id: 123,
    tx_ref: "alos_test",
    amount: 20,
    currency: "ZMW",
    customer: { email: "buyer@example.test" },
  };
  const api = load(
    "lib/payments.ts",
    {
      "firebase-admin/firestore": admin,
      "./server-services": { services: () => ({ db }) },
      "./content-policy": policy,
    },
    {
      fetch: async () => ({
        ok: true,
        json: async () => ({ status: "success", data: payment }),
      }),
    },
  );
  for (const override of [
    { amount: 1 },
    { currency: "USD" },
    { customer: { email: "other@example.test" } },
    { status: "failed" },
  ]) {
    const before = payment;
    payment = { ...payment, ...override };
    await assert.rejects(api.verifyPurchase("123"));
    payment = before;
    assert.equal(db.records.has("artistLedger/alos_test"), false);
  }
  await Promise.all([api.verifyPurchase("123"), api.verifyPurchase("123")]);
  assert.equal(
    db.records.get("artistLedger/alos_test").artistRevenueMinor,
    1600,
  );
  assert.equal(db.records.get("songs/song").sales, 1);
  assert.equal(
    db.records.get("users/buyer/purchases/song").orderId,
    "alos_test",
  );
  assert.equal(db.records.get("orders/alos_test").status, "paid");
});
test("ad settlement requires a signature, funded campaign and deduplicates revenue", async () => {
  const db = database({
    "adCampaigns/campaign": {
      approved: true,
      fundingVerified: true,
      currency: "ZMW",
      remainingBudgetMinor: 1000,
    },
    "songs/song": { uid: "artist", approved: true, adRevenueEnabled: true },
  });
  const api = load("app/api/ads/settlement/route.ts", {
    "next/server": { NextResponse: response },
    "firebase-admin/firestore": admin,
    "@/lib/server-services": { services: () => ({ db }) },
    "@/lib/content-policy": policy,
  });
  const payload = {
    eventId: "event",
    campaignId: "campaign",
    songId: "song",
    amountMinor: 500,
    currency: "ZMW",
    settlementReference: "provider-001",
  };
  const signed = (body) =>
    request(body, "", {
      "x-alos-signature": crypto
        .createHmac("sha256", "test-ad-key")
        .update(JSON.stringify(body))
        .digest("hex"),
    });
  assert.equal((await api.POST(request(payload))).status, 401);
  assert.equal((await api.POST(signed(payload))).status, 200);
  assert.equal((await api.POST(signed(payload))).status, 200);
  assert.equal(
    db.records.get("adCampaigns/campaign").remainingBudgetMinor,
    500,
  );
  assert.equal(db.records.get("artistLedger/ad_event").artistRevenueMinor, 400);
  assert.equal(
    (await api.POST(signed({ ...payload, amountMinor: 200 }))).status,
    400,
  );
  assert.equal(
    (
      await api.POST(
        signed({ ...payload, eventId: "overbudget", amountMinor: 600 }),
      )
    ).status,
    400,
  );
});
test("artist ad preferences require release ownership and reviewed eligibility", async () => {
  const db = database({
    "songs/song": {
      uid: "artist",
      approved: true,
      qualityStatus: "approved",
      copyrightStatus: "cleared",
    },
    "songs/pending": { uid: "artist", approved: false },
  });
  let uid = "other";
  const api = load("app/api/artist/preferences/route.ts", {
    "next/server": { NextResponse: response },
    "@/lib/server-services": {
      services: () => ({ db }),
      requireUser: async () => ({ uid }),
    },
    "@/lib/content-policy": policy,
  });
  const body = { songId: "song", allowAds: true, allowDownloads: true };
  assert.equal((await api.POST(request(body))).status, 403);
  uid = "artist";
  assert.equal((await api.POST(request(body))).status, 200);
  assert.equal(db.records.get("songs/song").adRevenueEnabled, true);
  assert.equal(
    (await api.POST(request({ ...body, songId: "pending" }))).status,
    200,
  );
  assert.equal(db.records.get("songs/pending").adRevenueEnabled, false);
  assert.equal(
    (await api.POST(request({ ...body, allowAds: false }))).status,
    200,
  );
  assert.equal(db.records.get("songs/song").adRevenueEnabled, false);
});
test("audio quality inspects actual lossless WAV bytes and rejects mislabelled files", async () => {
  const metadata = await import("music-metadata");
  const api = load("lib/audio-quality.ts", { "music-metadata": metadata });
  const rate = 44100,
    length = rate * 21,
    buffer = Buffer.alloc(44 + length * 2);
  buffer.write("RIFF");
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(length * 2, 40);
  const wave = new File([buffer], "master.wav", { type: "audio/wav" });
  const quality = await api.inspectAudio(wave, true);
  assert.equal(quality.lossless, true);
  assert.equal(quality.sampleRate, 44100);
  await assert.rejects(api.inspectAudio(wave, false), /MP3/);
  await assert.rejects(
    api.inspectAudio(new File(["not-a-recording"], "master.wav"), true),
  );
});
test("flutterwave webhook verifies both v3 verif-hash and v4 HMAC signatures", async () => {
  const verified = [];
  const api = load(
    "app/api/payments/webhook/route.ts",
    {
      "next/server": { NextResponse: response },
      "@/lib/payments": {
        verifyPurchase: async (id) => {
          verified.push(id);
        },
      },
    },
    { process: { env: { FLW_WEBHOOK_SECRET: "whsec_test_12345" } } },
  );
  const payload = {
    event: "charge.completed",
    data: { id: 98765, status: "successful" },
  };
  assert.equal((await api.POST(request(payload))).status, 401);
  assert.equal(
    (await api.POST(request(payload, "", { "verif-hash": "wrong" }))).status,
    401,
  );
  assert.equal(
    (
      await api.POST(
        request(payload, "", { "verif-hash": "whsec_test_12345" }),
      )
    ).status,
    200,
  );
  const v4Sig = crypto
    .createHmac("sha256", "whsec_test_12345")
    .update(JSON.stringify(payload))
    .digest("base64");
  assert.equal(
    (
      await api.POST(
        request(payload, "", { "flutterwave-signature": v4Sig }),
      )
    ).status,
    200,
  );
  assert.deepEqual(verified, ["98765", "98765"]);
});
test("SEO JSON-LD helpers generate valid MusicRecording and WebSite schemas", () => {
  const seo = load(
    "lib/seo.ts",
    {
      "@/lib/server-services": { services: () => ({}) },
      "@/lib/content-policy": policy,
      "@/lib/music-library": { normalizeTrack: (song) => song },
    },
    { process: { env: { SITE_URL: "https://www.alosmusic.com" } } },
  );
  const site = seo.websiteJsonLd();
  assert.equal(site["@graph"][1]["@type"], "WebSite");
  assert.equal(
    site["@graph"][1].potentialAction.target,
    "https://www.alosmusic.com/browse?q={search_term_string}",
  );
  const song = seo.songJsonLd({
    id: "song-1",
    title: "Grace Abounds",
    artist: "Choir Africa",
    uid: "artist-1",
    genre: "Worship",
    plays: 420,
    coverURL: "https://example.com/cover.jpg",
    premiumEnabled: true,
    priceMinor: 1500,
    currency: "ZMW",
  });
  assert.equal(song["@type"], "MusicRecording");
  assert.equal(song.url, "https://www.alosmusic.com/song/song-1");
  assert.equal(song.interactionStatistic.userInteractionCount, 420);
  assert.equal(song.offers.price, "15.00");
});
test("verified fan tips credit artist ledger once with configured tip share", async () => {
  const db = database({
    "orders/alos_tip_1": {
      type: "tip",
      uid: "fan-1",
      artistId: "artist-1",
      songId: "song-1",
      email: "fan@example.test",
      amountMinor: 5000,
      currency: "ZMW",
      artistShareBps: 8500,
      donorNote: "Be blessed!",
      status: "pending",
    },
  });
  const payment = {
    status: "successful",
    id: 555,
    tx_ref: "alos_tip_1",
    amount: 50,
    currency: "ZMW",
    customer: { email: "fan@example.test" },
  };
  const api = load(
    "lib/payments.ts",
    {
      "firebase-admin/firestore": admin,
      "./server-services": { services: () => ({ db }) },
      "./content-policy": policy,
    },
    {
      fetch: async () => ({
        ok: true,
        json: async () => ({ status: "success", data: payment }),
      }),
    },
  );
  const res = await api.verifyPurchase("555");
  assert.equal(res.type, "tip");
  assert.equal(
    db.records.get("artistLedger/alos_tip_1").artistRevenueMinor,
    4250,
  );
  assert.equal(db.records.get("artistLedger/alos_tip_1").type, "tip");
  assert.equal(db.records.get("orders/alos_tip_1").status, "paid");
});
test("copyright engine blocks exact duplicates and flags similar title/artist uploads", async () => {
  const engine = load("lib/copyright-engine.ts", {}, { process: { env: {} } });
  const sampleBytes = Buffer.alloc(16384);
  for (let i = 0; i < sampleBytes.length; i++) {
    sampleBytes[i] = (i * 37) % 256;
  }
  const hash = crypto.createHash("sha256").update(sampleBytes).digest("hex");

  const exact = await engine.runCopyrightScan({
    songId: "new-1",
    title: "Fresh Song",
    artist: "New Artist",
    bytes: sampleBytes,
    existingSongs: [
      { id: "old-1", title: "Original", artist: "Owner", approved: true, audioHash: hash },
    ],
  });
  assert.equal(exact.verdict, "blocked");
  assert.equal(exact.internalMatches[0].reason, "exact_hash");

  const fuzzy = await engine.runCopyrightScan({
    songId: "new-2",
    title: "Come and take your place",
    artist: "Kieth Wino",
    bytes: Buffer.from("different-audio-payload".repeat(300)),
    existingSongs: [
      {
        id: "old-2",
        title: "Come take your place",
        artist: "Kieth Wino",
        approved: true,
        audioHash: "other-hash",
      },
    ],
  });
  assert.equal(fuzzy.verdict, "review");
  assert.equal(fuzzy.internalMatches[0].reason, "title_artist_duplicate");

  const clean = await engine.runCopyrightScan({
    songId: "new-3",
    title: "Brand New Worship Anthem",
    artist: "Lusaka Choir",
    bytes: Buffer.from("unique-gospel-audio".repeat(400)),
    existingSongs: [
      { id: "old-3", title: "Different Track", artist: "Other", approved: true, audioHash: "x" },
    ],
  });
  assert.equal(clean.verdict, "clear");
});
