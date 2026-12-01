const fs = require("node:fs");
const path = require("node:path");
const { cert, getApps, initializeApp } = require("firebase-admin/app");
const { getSecurityRules } = require("firebase-admin/security-rules");
const { getStorage } = require("firebase-admin/storage");

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const key = match[1];
    if (process.env[key]) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

async function main() {
  loadEnvLocal();
  const projectId =
    process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.FIREBASE_PROJECT_ID;
  const clientEmail =
    process.env.FIREBASE_ADMIN_CLIENT_EMAIL || process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = (
    process.env.FIREBASE_ADMIN_PRIVATE_KEY || process.env.FIREBASE_PRIVATE_KEY
  )
    ?.replace(/\\n/g, "\n")
    .replace(/(-----BEGIN PRIVATE KEY-----)\s*/, "$1\n")
    .replace(/\s*(-----END PRIVATE KEY-----)/, "\n$1");
  const bucketName =
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    `${projectId}.firebasestorage.app`;

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("Missing Firebase Admin credentials in .env.local");
  }

  const app =
    getApps()[0] ||
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });

  const rules = getSecurityRules(app);

  // 1. Deploy Firestore rules
  const firestoreSource = fs.readFileSync(
    path.join(process.cwd(), "firestore.rules"),
    "utf8",
  );
  await rules.releaseFirestoreRulesetFromSource(firestoreSource);
  console.log("✔ Deployed firestore.rules to project:", projectId);

  // 2. Deploy Storage rules
  const storageSource = fs.readFileSync(
    path.join(process.cwd(), "storage.rules"),
    "utf8",
  );
  await rules.releaseStorageRulesetFromSource(storageSource, bucketName);
  console.log("✔ Deployed storage.rules to bucket:", bucketName);

  // 3. Apply Storage CORS configuration
  const cors = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "storage.cors.json"), "utf8"),
  );
  await getStorage(app).bucket(bucketName).setCorsConfiguration(cors);
  console.log("✔ Applied storage.cors.json to bucket:", bucketName);
}

main().catch((err) => {
  console.error("Firebase deploy failed:", err.message || err);
  process.exit(1);
});
