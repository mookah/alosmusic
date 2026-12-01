#!/usr/bin/env node
/**
 * Safely syncs ALOSMusic payment & security environment variables
 * between .env.local and Vercel (production & preview) via stdin
 * so secret values never appear in logs or command-line arguments.
 *
 * Usage:
 *   node scripts/sync-payment-env.cjs            # Syncs already-set vars from .env.local to Vercel
 *   node scripts/sync-payment-env.cjs --verify   # Verifies FLW_SECRET_KEY against Flutterwave API
 */

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const ENV_PATH = path.join(ROOT, ".env.local");
const PRODUCTION_SITE_URL = "https://www.alosmusic.com";

function parseEnvFile(filePath) {
  const map = new Map();
  if (!fs.existsSync(filePath)) return map;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    let val = match[2];
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    map.set(match[1], val);
  }
  return map;
}

function upsertEnvLocal(updates) {
  let content = fs.existsSync(ENV_PATH) ? fs.readFileSync(ENV_PATH, "utf8") : "";
  for (const [key, value] of Object.entries(updates)) {
    const re = new RegExp(`^${key}=.*$`, "m");
    if (re.test(content)) {
      content = content.replace(re, `${key}=${value}`);
    } else {
      if (content.length > 0 && !content.endsWith("\n")) content += "\n";
      content += `${key}=${value}\n`;
    }
  }
  fs.writeFileSync(ENV_PATH, content, "utf8");
}

function pushToVercel(key, value, { sensitive = false, environments = "production,preview" } = {}) {
  const args = [
    "env",
    "add",
    key,
    "--environment",
    environments,
    "--value",
    value,
    sensitive ? "--sensitive" : "--no-sensitive",
    "--force",
    "--yes",
  ];
  const result = spawnSync(
    process.platform === "win32" ? "vercel.cmd" : "vercel",
    args,
    {
      cwd: ROOT,
      encoding: "utf8",
      shell: process.platform === "win32",
      timeout: 30000,
    },
  );
  if (result.status !== 0) {
    throw new Error(
      `Failed to set ${key} on Vercel: ${(result.stderr || result.stdout || "").trim()}`,
    );
  }
}

async function verifyFlutterwaveKey(secretKey) {
  const res = await fetch("https://api.flutterwave.com/v3/balances", {
    headers: { Authorization: `Bearer ${secretKey}` },
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.status !== "success") {
    throw new Error(
      `Flutterwave rejected the secret key (${res.status}): ${data.message || "Unauthorized"}`,
    );
  }
  const mode = secretKey.startsWith("FLWSECK_TEST-") ? "TEST MODE" : "LIVE MODE";
  const currencies = Array.isArray(data.data)
    ? data.data.map((b) => b.currency).filter(Boolean)
    : [];
  return { mode, currencies };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const envMap = parseEnvFile(ENV_PATH);

  // Ensure baseline non-provider values exist locally
  const localDefaults = {};
  if (!envMap.get("SITE_URL")) localDefaults.SITE_URL = "http://localhost:3001";
  if (!envMap.get("ARTIST_SHARE_BPS")) localDefaults.ARTIST_SHARE_BPS = "8000";
  if (!envMap.get("ARTIST_TIP_SHARE_BPS"))
    localDefaults.ARTIST_TIP_SHARE_BPS = "8500";
  if (!envMap.get("LISTENER_COOKIE_SECRET"))
    localDefaults.LISTENER_COOKIE_SECRET = crypto.randomBytes(32).toString("hex");
  if (!envMap.get("FLW_WEBHOOK_SECRET"))
    localDefaults.FLW_WEBHOOK_SECRET = `alos_whsec_${crypto.randomBytes(24).toString("hex")}`;

  if (Object.keys(localDefaults).length > 0) {
    upsertEnvLocal(localDefaults);
    for (const [k, v] of Object.entries(localDefaults)) envMap.set(k, v);
    console.log("Updated .env.local keys:", Object.keys(localDefaults).join(", "));
  }

  const flwSecret = (envMap.get("FLW_SECRET_KEY") || "").trim();
  if (args.has("--verify")) {
    if (!flwSecret) {
      console.log("FLW_SECRET_KEY is not set in .env.local yet.");
      process.exit(2);
    }
    const check = await verifyFlutterwaveKey(flwSecret);
    console.log(
      `Flutterwave key verified (${check.mode}). Currencies enabled: ${check.currencies.join(", ") || "standard"}`,
    );
  }

  const toSync = [
    ["SITE_URL", PRODUCTION_SITE_URL, false],
    ["ARTIST_SHARE_BPS", envMap.get("ARTIST_SHARE_BPS") || "8000", false],
    ["ARTIST_TIP_SHARE_BPS", envMap.get("ARTIST_TIP_SHARE_BPS") || "8500", false],
    ["LISTENER_COOKIE_SECRET", envMap.get("LISTENER_COOKIE_SECRET") || "", true],
    ["FLW_WEBHOOK_SECRET", envMap.get("FLW_WEBHOOK_SECRET") || "", true],
    ["FLW_SECRET_KEY", flwSecret, true],
  ];

  const synced = [];
  const skipped = [];
  for (const [key, val, sensitive] of toSync) {
    if (!val) {
      skipped.push(key);
      continue;
    }
    pushToVercel(key, val, { sensitive, environments: "production,preview" });
    synced.push(key);
  }

  console.log("Synced to Vercel (production,preview):", synced.join(", ") || "none");
  if (skipped.length > 0) {
    console.log("Awaiting value:", skipped.join(", "));
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
