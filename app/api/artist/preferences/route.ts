import { NextRequest, NextResponse } from "next/server";
import { requireUser, services } from "@/lib/server-services";
import { publishable } from "@/lib/content-policy";
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const { songId, allowAds, allowDownloads } = await request.json();
    if (
      !/^[\w-]{1,160}$/.test(songId || "") ||
      typeof allowAds !== "boolean" ||
      typeof allowDownloads !== "boolean"
    )
      return NextResponse.json(
        { error: "Invalid release preferences" },
        { status: 400 },
      );
    const { db } = services();
    await db.runTransaction(async (transaction) => {
      const ref = db.collection("songs").doc(songId);
      const song = (await transaction.get(ref)).data();
      if (!song || song.uid !== user.uid)
        throw new Error("Release access denied");
      transaction.update(ref, {
        monetizationEnabled: allowAds,
        allowDownloads,
        adRevenueEnabled:
          allowAds &&
          song.approved === true &&
          publishable(song) &&
          song.qualityStatus === "approved" &&
          song.copyrightStatus === "cleared",
      });
    });
    return NextResponse.json({ updated: true });
  } catch {
    return NextResponse.json(
      {
        error:
          "Couldn't update release preferences. Sign in with the owning artist account.",
      },
      { status: 403 },
    );
  }
}
