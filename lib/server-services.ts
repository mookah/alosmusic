import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import type { NextRequest } from "next/server";

export function services() {
  const projectId =
    process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.FIREBASE_PROJECT_ID;
  const clientEmail =
    process.env.FIREBASE_ADMIN_CLIENT_EMAIL ||
    process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = (
    process.env.FIREBASE_ADMIN_PRIVATE_KEY || process.env.FIREBASE_PRIVATE_KEY
  )?.replace(/\\n/g, "\n")
    .replace(/(-----BEGIN PRIVATE KEY-----)\s*/, "$1\n")
    .replace(/\s*(-----END PRIVATE KEY-----)/, "\n$1");
  if (!projectId || !clientEmail || !privateKey)
    throw new Error("Firebase service credentials are not configured");
  const app =
    getApps()[0] ||
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  return { db: getFirestore(app), auth: getAuth(app) };
}

export async function requireUser(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) throw new Error("Sign in to continue");
  return services().auth.verifyIdToken(token);
}

export async function requireModerator(request: NextRequest) {
  const user = await requireUser(request);
  if (user.admin !== true && user.moderator !== true)
    throw new Error("Moderator access required");
  return user;
}
