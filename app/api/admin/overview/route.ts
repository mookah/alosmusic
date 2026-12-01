import { NextRequest, NextResponse } from "next/server";
import { requireModerator, services } from "@/lib/server-services";
import { playCount, publishable } from "@/lib/content-policy";
import { songDateSeconds } from "@/lib/seo";

type CurrencyTotals = Record<string, number>;

type ArtistSummary = {
  artistId: string;
  artistName: string;
  songsCount: number;
  liveSongs: number;
  totalPlays: number;
  salesCount: number;
  adCount: number;
  grossByCurrency: CurrencyTotals;
  artistRevenueByCurrency: CurrencyTotals;
  platformRevenueByCurrency: CurrencyTotals;
};

export async function GET(request: NextRequest) {
  try {
    await requireModerator(request);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Moderator access required",
      },
      { status: 403 },
    );
  }

  try {
    const { db } = services();
    const [songsSnap, ledgerSnap, reportsSnap] = await Promise.all([
      db.collection("songs").limit(2000).get(),
      db.collection("artistLedger").limit(5000).get(),
      db.collection("contentReports").where("status", "==", "open").limit(200).get(),
    ]);

    let totalSongs = 0;
    let liveSongs = 0;
    let pendingSongs = 0;
    let rejectedSongs = 0;
    let totalPlays = 0;

    const byYear: Record<string, number> = {};
    const byYearMonth: Record<string, number[]> = {};
    const byDateMap = new Map<
      string,
      { date: string; total: number; live: number; pending: number }
    >();
    const artistMap = new Map<string, ArtistSummary>();

    const ensureArtist = (artistId: string, artistName = "Unknown Artist") => {
      const existing = artistMap.get(artistId);
      if (existing) {
        if (existing.artistName === "Unknown Artist" && artistName) {
          existing.artistName = artistName;
        }
        return existing;
      }
      const created: ArtistSummary = {
        artistId,
        artistName: artistName || "Unknown Artist",
        songsCount: 0,
        liveSongs: 0,
        totalPlays: 0,
        salesCount: 0,
        adCount: 0,
        grossByCurrency: {},
        artistRevenueByCurrency: {},
        platformRevenueByCurrency: {},
      };
      artistMap.set(artistId, created);
      return created;
    };

    for (const doc of songsSnap.docs) {
      const data = doc.data();
      totalSongs += 1;
      const isLive = publishable(data);
      const status = String(data.status || "").toLowerCase();
      if (isLive) liveSongs += 1;
      else if (status === "rejected" || status === "taken_down")
        rejectedSongs += 1;
      else pendingSongs += 1;

      const plays = playCount(data);
      totalPlays += plays;

      const uid = String(data.uid || data.artistId || `unknown_${doc.id}`);
      const name = String(data.artist || "Unknown Artist").trim();
      const artist = ensureArtist(uid, name);
      artist.songsCount += 1;
      if (isLive) artist.liveSongs += 1;
      artist.totalPlays += plays;

      const secs =
        songDateSeconds(data.uploadedAt) ||
        songDateSeconds(data.createdAt) ||
        songDateSeconds(data.publishedAt);

      if (secs) {
        const dt = new Date(secs * 1000);
        const year = String(dt.getUTCFullYear());
        const monthIndex = dt.getUTCMonth();
        const dateKey = dt.toISOString().slice(0, 10);

        byYear[year] = (byYear[year] || 0) + 1;
        if (!byYearMonth[year]) {
          byYearMonth[year] = Array.from({ length: 12 }, () => 0);
        }
        byYearMonth[year][monthIndex] += 1;

        const day = byDateMap.get(dateKey) || {
          date: dateKey,
          total: 0,
          live: 0,
          pending: 0,
        };
        day.total += 1;
        if (isLive) day.live += 1;
        else day.pending += 1;
        byDateMap.set(dateKey, day);
      }
    }

    const totalGrossByCurrency: CurrencyTotals = {};
    const totalArtistRevenueByCurrency: CurrencyTotals = {};
    const totalPlatformRevenueByCurrency: CurrencyTotals = {};

    for (const doc of ledgerSnap.docs) {
      const entry = doc.data();
      const artistId = String(entry.artistId || "unknown");
      const currency = String(entry.currency || "ZMW").toUpperCase();
      const gross = Number(entry.grossMinor || 0);
      const earned = Number(entry.artistRevenueMinor || 0);
      const platform = Math.max(0, gross - earned);

      totalGrossByCurrency[currency] =
        (totalGrossByCurrency[currency] || 0) + gross;
      totalArtistRevenueByCurrency[currency] =
        (totalArtistRevenueByCurrency[currency] || 0) + earned;
      totalPlatformRevenueByCurrency[currency] =
        (totalPlatformRevenueByCurrency[currency] || 0) + platform;

      const artist = ensureArtist(artistId);
      if (entry.type === "sale") artist.salesCount += 1;
      if (entry.type === "ad") artist.adCount += 1;
      artist.grossByCurrency[currency] =
        (artist.grossByCurrency[currency] || 0) + gross;
      artist.artistRevenueByCurrency[currency] =
        (artist.artistRevenueByCurrency[currency] || 0) + earned;
      artist.platformRevenueByCurrency[currency] =
        (artist.platformRevenueByCurrency[currency] || 0) + platform;
    }

    const uploadsByDate = [...byDateMap.values()].sort((a, b) =>
      b.date.localeCompare(a.date),
    );

    const artists = [...artistMap.values()].sort((a, b) => {
      const revA = Object.values(a.artistRevenueByCurrency).reduce(
        (sum, v) => sum + v,
        0,
      );
      const revB = Object.values(b.artistRevenueByCurrency).reduce(
        (sum, v) => sum + v,
        0,
      );
      return revB - revA || b.totalPlays - a.totalPlays;
    });

    const years = Object.keys(byYear).sort((a, b) => b.localeCompare(a));

    return NextResponse.json({
      summary: {
        totalSongs,
        liveSongs,
        pendingSongs,
        rejectedSongs,
        totalPlays,
        totalArtists: artists.length,
        openReports: reportsSnap.size,
        totalGrossByCurrency,
        totalArtistRevenueByCurrency,
        totalPlatformRevenueByCurrency,
      },
      uploads: {
        years,
        byYear,
        byYearMonth,
        byDate: uploadsByDate,
      },
      artists,
      readiness: {
        adsenseConfigured: Boolean(process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER_ID),
        flutterwaveConfigured: Boolean(
          process.env.FLW_SECRET_KEY && process.env.FLW_WEBHOOK_SECRET,
        ),
        adSettlementConfigured: Boolean(process.env.AD_SETTLEMENT_SECRET),
        siteUrlConfigured: Boolean(process.env.SITE_URL),
        geminiAiConfigured: Boolean(process.env.GEMINI_API_KEY),
      },
    });
  } catch (error) {
    console.error("Admin overview error:", error);
    return NextResponse.json(
      { error: "Failed to load admin analytics" },
      { status: 500 },
    );
  }
}
