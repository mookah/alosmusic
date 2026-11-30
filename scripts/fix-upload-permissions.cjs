// Adds only the missing private upload paths; preserves all other live rules.
const fs = require("node:fs");
const path = require("node:path");
require("@next/env").loadEnvConfig(process.cwd());

async function main() {
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.FIREBASE_PROJECT_ID;
  if (projectId !== process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID)
    throw new Error("Client and Admin Firebase projects must match");
  const privateKey = (process.env.FIREBASE_ADMIN_PRIVATE_KEY || process.env.FIREBASE_PRIVATE_KEY || "")
    .replace(/\\n/g, "\n")
    .replace(/(-----BEGIN PRIVATE KEY-----)\s*/, "$1\n")
    .replace(/\s*(-----END PRIVATE KEY-----)/, "\n$1");
  const credential = require("firebase-admin/app").cert({
    projectId,
    clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL || process.env.FIREBASE_CLIENT_EMAIL,
    privateKey,
  });
  const { access_token } = await credential.getAccessToken();
  async function api(resource, method = "GET", body) {
    const response = await fetch(`https://firebaserules.googleapis.com/v1/${resource}`, {
      method,
      headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(`${method} ${resource}: ${data.error?.message || response.status}`);
    return data;
  }
  const root = `projects/${projectId}`;
  const { releases = [] } = await api(`${root}/releases`);
  const backupDir = path.join(process.cwd(), ".qa-tools", "upload-rules", new Date().toISOString().replace(/[:.]/g, "-"));
  fs.mkdirSync(backupDir, { recursive: true });
  const plans = [];
  for (const [service, file, start, end] of [
    ["cloud.firestore", "firestore.rules", "    match /releaseAssets/{songId}", "    match /artistLedger/"],
    ["firebase.storage/", "storage.rules", "    match /masters/{uid}/{songId}/{filename}", "    match /{allPaths=**}"],
  ]) {
    const release = releases.find((r) => service.endsWith("/") ? r.name.includes(`/releases/${service}`) : r.name.endsWith(`/releases/${service}`));
    if (!release) throw new Error(`No live release found for ${service}`);
    const ruleset = await api(release.rulesetName);
    fs.writeFileSync(path.join(backupDir, `${file}.backup.json`), JSON.stringify({ release, ruleset }, null, 2));
    const source = structuredClone(ruleset.source);
    if (source.files.length !== 1) throw new Error(`Expected one source file for ${service}`);
    const current = source.files[0].content;
    const marker = service === "cloud.firestore" ? "match /releaseAssets/" : "match /masters/";
    if (current.includes(marker)) {
      console.log(`${service}: path already configured; no changes made`);
      continue;
    }
    const local = fs.readFileSync(file, "utf8");
    const from = local.indexOf(start), to = local.indexOf(end, from);
    if (from < 0 || to < 0) throw new Error(`Cannot locate private rule in ${file}`);
    const addition = local.slice(from, to)
      .replace(/owns\(resource\.data\.uid\)/g, "(request.auth != null && request.auth.uid == resource.data.uid)")
      .replace(/owns\(request\.resource\.data\.uid\)/g, "(request.auth != null && request.auth.uid == request.resource.data.uid)")
      .replace(/moderator\(\)/g, "(request.auth != null && (request.auth.token.get('admin', false) == true || request.auth.token.get('moderator', false) == true))")
      .replace(/owner\(uid\)/g, "(request.auth != null && request.auth.uid == uid)");
    // Insert after the last existing match, inside the database/bucket scope.
    const closing = current.match(/\s*}\s*}\s*$/);
    if (!closing) throw new Error(`Unexpected source structure for ${service}`);
    source.files[0].content = current.slice(0, closing.index) + "\n" + addition + closing[0];
    fs.writeFileSync(path.join(backupDir, file), source.files[0].content);
    // Creating a ruleset compiles it without changing the enforced release.
    const compiled = await api(`${root}/rulesets`, "POST", { source });
    plans.push({ release, source, compiled });
    console.log(`${service}: compiled successfully`);
  }
  console.log(`Rules and rollback references saved to ${backupDir}`);
  if (!process.argv.includes("--apply")) {
    console.log("Preview complete. Pass --apply to publish the compiled rules.");
    return;
  }
  for (const { release, compiled } of plans) {
    const latest = await api(release.name);
    if (latest.rulesetName !== release.rulesetName) throw new Error("Live rules changed during preparation; rerun to preserve those changes");
    await api(release.name, "PATCH", { release: { name: release.name, rulesetName: compiled.name }, updateMask: "rulesetName" });
    const verified = await api(release.name);
    if (verified.rulesetName !== compiled.name) throw new Error("Release verification failed");
    console.log(`${release.name}: published and verified`);
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
