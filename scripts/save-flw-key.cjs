#!/usr/bin/env node
/**
 * Saves FLW_SECRET_KEY (and optional FLW_WEBHOOK_SECRET) locally into .env.local,
 * verifies the key live with Flutterwave, and pushes directly to Vercel Production.
 *
 * Run locally in PowerShell (never exposes keys in chat):
 *   node scripts/save-flw-key.cjs
 */

const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");
const { spawnSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const ENV_PATH = path.join(ROOT, ".env.local");

function upsertEnv(key, value) {
  let content = fs.existsSync(ENV_PATH) ? fs.readFileSync(ENV_PATH, "utf8") : "";
  const re = new RegExp(`^${key}=.*$`, "m");
  if (re.test(content)) {
    content = content.replace(re, `${key}=${value}`);
  } else {
    if (content.length > 0 && !content.endsWith("\n")) content += "\n";
    content += `${key}=${value}\n`;
  }
  fs.writeFileSync(ENV_PATH, content, "utf8");
}

function ask(rl, prompt) {
  return new Promise((resolve) => rl.question(prompt, (ans) => resolve(ans.trim())));
}

async function main() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    console.log("\n=== ALOSMUSIC Flutterwave Configuration ===\n");
    const secretKey = await ask(
      rl,
      "Paste Flutterwave Secret Key (FLWSECK-... or FLWSECK_TEST-...): ",
    );
    if (!/^FLWSECK(_TEST)?-[A-Za-z0-9-]+$/.test(secretKey)) {
      console.error(
        "\nThat does not look like a Flutterwave v3 Secret Key (expected FLWSECK-... or FLWSECK_TEST-...).",
      );
      process.exit(1);
    }

    const customWebhook = await ask(
      rl,
      "Paste Flutterwave Webhook Secret Hash (press Enter to keep auto-generated one): ",
    );

    upsertEnv("FLW_SECRET_KEY", secretKey);
    if (customWebhook) {
      upsertEnv("FLW_WEBHOOK_SECRET", customWebhook);
    }

    console.log("\nVerifying key with Flutterwave and syncing to Vercel Production...\n");
    const sync = spawnSync(
      process.execPath,
      [path.join(__dirname, "sync-payment-env.cjs"), "--verify"],
      { cwd: ROOT, stdio: "inherit" },
    );
    if (sync.status !== 0) {
      process.exit(sync.status || 1);
    }
    console.log("\nDone! Flutterwave is configured locally and on Vercel Production.");
  } finally {
    rl.close();
  }
}

main();
