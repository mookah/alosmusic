import { NextRequest, NextResponse } from "next/server";

type ActionLink = { label: string; href: string };

const SYSTEM_CONTEXT = `You are ALOS AI, the friendly, intelligent music studio assistant for ALOSMusic (alosmusic.com) — Africa's leading gospel music streaming and creator platform.
Key platform facts you must always follow accurately:
- Uploading is currently 100% free during launch.
- Streaming MP3 requirement: MP3 format, at least 128 kbps, 44.1 kHz, minimum 20 seconds, under 100 MB.
- Optional Lossless Master (for Buy HQ sales): genuine lossless WAV or FLAC, 16-bit / 44.1 kHz or higher, matching the MP3 duration within 3 seconds, under 200 MB, priced between ZMW 1 and ZMW 10,000.
- Cover artwork: square (1:1), at least 600x600 pixels, under 10 MB.
- Allowed genres: Gospel, Worship, Praise, Afro Gospel, Acoustic, Choir.
- Monetization: Artists keep 80% (8000 bps) of verified lossless master sales and settled direct sponsor campaigns. Listeners pay via Mobile Money (MTN MoMo, Airtel Money, Zamtel) and Visa/Mastercard via Flutterwave.
- Review & Copyright: Every new upload stays private in pending review until moderators verify gospel message/lyrics, audio quality, and ownership/duplicate hash checks.
- Play Counts: Verified server-side after qualified playback with signed listener session and 30-minute repeat cooldown to prevent fake/bot plays.
Keep replies concise, encouraging, practical, and musical (under 140 words).`;

function localExpertReply(
  rawMessage: string,
  pathname: string,
): { reply: string; actions: ActionLink[] } {
  const q = rawMessage.toLowerCase();

  if (
    q.includes("earn") ||
    q.includes("money") ||
    q.includes("monetiz") ||
    q.includes("payout") ||
    q.includes("paid") ||
    q.includes("revenue")
  ) {
    return {
      reply:
        "Artists earn on ALOSMusic in two main ways right now:\n1) **Lossless Master Sales (80% Artist Share):** Attach a genuine 16-bit WAV or FLAC master on upload and set your price in ZMW. Fans pay via Mobile Money or Card.\n2) **Direct Gospel Sponsorships:** Keep monetization enabled on approved songs to receive settled campaign shares in your Artist Studio ledger.\n\nUploads are completely free during launch!",
      actions: [
        { label: "Read Monetize Guide", href: "/monetize" },
        { label: "Open Artist Studio", href: "/dashboard" },
        { label: "Upload a Song", href: "/upload" },
      ],
    };
  }

  if (
    q.includes("upload") ||
    q.includes("mp3") ||
    q.includes("wav") ||
    q.includes("flac") ||
    q.includes("cover") ||
    q.includes("artwork") ||
    q.includes("requirement") ||
    q.includes("error") ||
    q.includes("fail")
  ) {
    return {
      reply:
        "Here is the exact studio checklist so your upload succeeds on the first try:\n• **Streaming Audio:** MP3, at least 128 kbps, 44.1 kHz, 20+ seconds (max 100 MB).\n• **Cover Art:** Perfect **square** (e.g., 1000×1000 px, minimum 600×600 px, under 10 MB).\n• **Optional HQ Master:** Genuine lossless WAV or FLAC (16-bit / 44.1 kHz) matching your MP3 length within 3 seconds.\n• **Lyrics & Pledge:** Add lyrics or worship notes and confirm both gospel & rights checkboxes.",
      actions: [
        { label: "Go to Release Studio", href: "/upload" },
        { label: "Monetize Requirements", href: "/monetize" },
      ],
    };
  }

  if (
    q.includes("pending") ||
    q.includes("review") ||
    q.includes("approve") ||
    q.includes("copyright") ||
    q.includes("reject") ||
    q.includes("report")
  ) {
    return {
      reply:
        "Every new song enters **Pending Review** first so our team can verify audio quality, gospel alignment, and copyright/duplicate clearance before publishing live. You can watch your status update in real time inside **Artist Studio**. If you spot an unauthorized upload, submit a notice on our Copyright Report page.",
      actions: [
        { label: "Check Release Status", href: "/dashboard" },
        { label: "Copyright & DMCA Policy", href: "/copyright" },
        { label: "Report an Issue", href: "/report" },
      ],
    };
  }

  if (
    q.includes("profile") ||
    q.includes("new artist") ||
    q.includes("start") ||
    q.includes("step") ||
    q.includes("guide") ||
    q.includes("setup")
  ) {
    return {
      reply:
        "Welcome to ALOSMusic! Here is your fast 4-step launch path:\n1) **Build Your Profile:** Add your stage name, testimony/bio, ministry, city, and studio photo.\n2) **Drop Your First Release:** Upload your MP3 + square cover art + lyrics (lyrics help you rank on Google!).\n3) **Enable Monetization:** Add your Mobile Money/payout note and optional WAV/FLAC master.\n4) **Share Everywhere:** Use the Share button on your song to post directly to WhatsApp & Facebook.",
      actions: [
        { label: "Customize Profile", href: "/profile" },
        { label: "Upload First Song", href: "/upload" },
        { label: "Monetize Guide", href: "/monetize" },
      ],
    };
  }

  if (
    q.includes("play") ||
    q.includes("stream") ||
    q.includes("count") ||
    q.includes("chart") ||
    q.includes("trending")
  ) {
    return {
      reply:
        "ALOSMusic verifies plays server-side! A listen counts once a listener streams at least 15 seconds of real audio (skipping/seeking doesn't fake it) with a 30-minute per-song repeat cooldown. That keeps Charts, Trending, and your Artist Studio numbers authentic and trusted by sponsors.",
      actions: [
        { label: "View Live Charts", href: "/charts" },
        { label: "Explore Trending", href: "/trending" },
      ],
    };
  }

  if (
    q.includes("mobile money") ||
    q.includes("card") ||
    q.includes("buy") ||
    q.includes("purchase") ||
    q.includes("download")
  ) {
    return {
      reply:
        "Streaming MP3s is free for everyone! If an artist enables free downloads, tap the download icon on any track. To own studio-quality lossless audio (**WAV/FLAC**), tap **Buy HQ** on any song and pay securely via **Mobile Money** (MTN, Airtel, Zamtel) or **Visa/Mastercard**—80% goes straight to the artist's ledger.",
      actions: [
        { label: "Browse Music", href: "/browse" },
        { label: "Your Saved Library", href: "/library" },
      ],
    };
  }

  if (q.includes("admin") || q.includes("google ad") || q.includes("adsense")) {
    return {
      reply:
        "Admins with moderator claims can open **Admin Analytics (`/admin`)** to view songs uploaded by date/year, artist revenue totals, and Google Ads readiness, or open **Moderation Queue (`/moderation`)** to approve releases.",
      actions: [
        { label: "Admin Analytics", href: "/admin" },
        { label: "Moderation Queue", href: "/moderation" },
      ],
    };
  }

  return {
    reply: `I'm **ALOS AI**, your studio guide on ALOSMusic${pathname ? ` (currently on ${pathname})` : ""}! Ask me anything about:\n• Setting up your artist profile\n• Uploading songs & cover art requirements\n• Earning 80% via Mobile Money & Cards\n• Play counting, charts, or copyright review`,
    actions: [
      { label: "Monetize Guide", href: "/monetize" },
      { label: "Upload Music", href: "/upload" },
      { label: "Explore Charts", href: "/charts" },
    ],
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const message =
      typeof body.message === "string" ? body.message.trim().slice(0, 800) : "";
    const pathname =
      typeof body.pathname === "string" ? body.pathname.slice(0, 120) : "/";
    if (!message) {
      return NextResponse.json(
        { error: "Please enter a question." },
        { status: 400 },
      );
    }

    const fallback = localExpertReply(message, pathname);
    const geminiKey = process.env.GEMINI_API_KEY;

    if (geminiKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: SYSTEM_CONTEXT }] },
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      text: `User is currently on page "${pathname}". Question: ${message}`,
                    },
                  ],
                },
              ],
              generationConfig: { temperature: 0.5, maxOutputTokens: 320 },
            }),
            signal: AbortSignal.timeout(10000),
          },
        );
        if (res.ok) {
          const data = await res.json();
          const aiText =
            data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (aiText) {
            return NextResponse.json({
              reply: aiText,
              actions: fallback.actions,
              poweredBy: "gemini",
            });
          }
        }
      } catch {
        /* Gracefully fall back to built-in ALOSMusic expert engine */
      }
    }

    return NextResponse.json({
      reply: fallback.reply,
      actions: fallback.actions,
      poweredBy: "alos-expert",
    });
  } catch {
    return NextResponse.json(
      { error: "Assistant is temporarily unavailable." },
      { status: 500 },
    );
  }
}
