import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { requireModerator, requireUser, services } from "@/lib/server-services";
import { validateReviewInput, type SiteReviewItem } from "@/lib/reviews";
import { getSiteReviewsSnapshot, mapReviewDoc } from "@/lib/reviews-server";

export async function GET(request: NextRequest) {
  const includeHiddenRequested =
    request.nextUrl.searchParams.get("includeHidden") === "1";

  let currentUid = "";
  let isMod = false;

  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    try {
      const user = await requireUser(request);
      currentUid = user.uid;
      isMod = user.admin === true || user.moderator === true;
    } catch {
      // Public GET still succeeds even if token is missing or expired.
    }
  }

  const { summary, reviews, allReviews } = await getSiteReviewsSnapshot({
    includeHidden: includeHiddenRequested && isMod,
  });

  let myReview: SiteReviewItem | null = null;
  if (currentUid) {
    myReview = allReviews.find((r) => r.id === currentUid) || null;
    if (!myReview) {
      try {
        const { db } = services();
        const ownSnap = await db.collection("siteReviews").doc(currentUid).get();
        if (ownSnap.exists) {
          myReview = mapReviewDoc(
            ownSnap.id,
            ownSnap.data() as Record<string, unknown>,
          );
        }
      } catch {
        // Ignore lookup error
      }
    }
  }

  return NextResponse.json(
    {
      summary,
      reviews,
      myReview,
    },
    {
      headers: {
        "Cache-Control": authHeader
          ? "private, no-store"
          : "public, s-maxage=30, stale-while-revalidate=60",
      },
    },
  );
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const body = await request.json();

    const fallbackName =
      user.name ||
      (user.email ? user.email.split("@")[0] : "") ||
      "ALOSMusic Listener";

    const parsed = validateReviewInput({
      rating: body.rating,
      role: body.role,
      displayName:
        typeof body.displayName === "string" && body.displayName.trim()
          ? body.displayName
          : fallbackName,
      country: body.country,
      comment: body.comment,
    });

    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { db } = services();
    const docRef = db.collection("siteReviews").doc(user.uid);
    const existing = await docRef.get();
    const now = Timestamp.now();
    const prevData = existing.exists
      ? (existing.data() as Record<string, unknown>)
      : null;

    const status = prevData?.status === "hidden" ? "hidden" : "published";
    const record = {
      uid: user.uid,
      displayName: parsed.data.displayName,
      role: parsed.data.role,
      country: parsed.data.country,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      status,
      createdAt: prevData?.createdAt || now,
      updatedAt: now,
    };

    await docRef.set(record, { merge: true });

    const { summary, reviews } = await getSiteReviewsSnapshot();
    const myReview = mapReviewDoc(user.uid, record);

    return NextResponse.json({
      saved: true,
      updated: existing.exists,
      myReview,
      summary,
      reviews,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not save your rating";
    const status = /Sign in/i.test(message) ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requireModerator(request);
    const body = await request.json();
    const uid = typeof body.uid === "string" ? body.uid.trim() : "";
    if (!uid || !/^[\w-]{1,160}$/.test(uid)) {
      return NextResponse.json({ error: "Invalid review ID" }, { status: 400 });
    }

    const { db } = services();
    const docRef = db.collection("siteReviews").doc(uid);

    if (body.action === "delete") {
      await docRef.delete();
      return NextResponse.json({ deleted: true, uid });
    }

    const nextStatus = body.status === "hidden" ? "hidden" : "published";
    await docRef.set(
      {
        status: nextStatus,
        moderatedAt: Timestamp.now(),
      },
      { merge: true },
    );

    return NextResponse.json({ updated: true, uid, status: nextStatus });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Moderation update failed";
    const status = /Moderator|Sign in/i.test(message) ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
