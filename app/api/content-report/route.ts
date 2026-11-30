import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { requireUser, services } from "@/lib/server-services";
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const { songId, reason, description: details } = await request.json();
    if (
      !/^[\w-]{1,160}$/.test(songId || "") ||
      !["copyright", "secular", "quality"].includes(reason) ||
      typeof details !== "string" ||
      details.trim().length < 10 ||
      details.length > 4000
    )
      return NextResponse.json(
        { error: "A song, reason and description are required" },
        { status: 400 },
      );
    const { db } = services();
    if (!(await db.collection("songs").doc(songId).get()).exists)
      return NextResponse.json({ error: "Song not found" }, { status: 404 });
    await db
      .collection("contentReports")
      .doc(`${user.uid}_${songId}_${reason}`)
      .set({
        songId,
        uid: user.uid,
        reason,
        description: details.trim(),
        status: "open",
        createdAt: Timestamp.now(),
      });
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json(
      { error: "Sign in to submit a report" },
      { status: 401 },
    );
  }
}
