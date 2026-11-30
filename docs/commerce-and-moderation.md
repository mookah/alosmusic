# Commerce, Plays and Gospel Review

## Required Before Production

This release supplies the interface and server integrations. It does not activate a payment account, an advertising network, payouts or automatic copyright recognition.

- Configure Firebase Admin credentials using the existing FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY (FIREBASE_ADMIN_* aliases also work).
- Review and deploy firestore.rules and storage.rules in your Firebase project. They are NOT deployed by this code change. Reconcile existing profile fields/storage paths before replacing production rules. Private releaseAssets, artistLedger and master paths must never be publicly writable/readable.
- Restrict Admin service-account access. Grant moderator/admin custom claims via trusted Firebase Admin tooling, never user profile fields. The /moderation page requires those claims.
- Audit existing songs for gospel content and distribution rights. Unflagged legacy releases (no approved field and no status) remain available for compatibility; explicitly unapproved releases are hidden. This does not establish copyright ownership or make a premium edition available. Previously public master URLs must have their tokens revoked.
- Publish refund, licensing, privacy and artist revenue-share terms before enabling purchases.

## Payments

Set FLW_SECRET_KEY, FLW_WEBHOOK_SECRET, SITE_URL (your public HTTPS origin) and ARTIST_SHARE_BPS (0-10000; default 8000). Start with Flutterwave test credentials. Zambia mobile money requires an eligible Flutterwave merchant account; cards and mobile money availability are subject to your account.

Configure the Flutterwave webhook URL as SITE_URL/api/payments/webhook. The webhook validates the HMAC signature and independently verifies the transaction. The browser callback /purchase also verifies with the server. An exact matching order reference, currency, amount and account email is required. A Firestore transaction grants the purchase entitlement and records revenue once, including on repeated webhooks.

An approved MP3 stream is free to play. An artist may permit free MP3 downloads. Buying requires an actual separately uploaded WAV/FLAC master, not an upscaled MP3. Signed master download links last five minutes; do not persist them as public URLs. Download restrictions are not DRM: a public streaming file can still be captured by a listener.

Recorded earnings are not settled payouts. Payout processing and artist subscriptions are not active. Upload subscription is marked Coming soon, and uploads remain free.

## Play Counts

Guest and authenticated sessions can count after at least 15 seconds of playback and server elapsed time. A signed listener cookie and a 30-minute listener/song cooldown suppress repeated counts. Atomic updates reconcile the legacy plays and streams fields. This deters accidental duplicates, not sophisticated fraud: add provider-side bot controls and rate limits before using counts for financial reporting. Enable Firestore TTL cleanup on listeningSessions.expiresAt.

## Gospel, Copyright and Quality

New uploads are pending, not immediately public in the music library. They require gospel and rights declarations, lyrics/message and licensing notes. Audio metadata is inspected client-side and independently server-side at approval. MP3 requires at least 128 kbps, 44.1 kHz and 20 seconds. Premium WAV/FLAC requires genuine lossless encoding and at least 16-bit/44.1 kHz with matching duration. Container checks cannot prove that a lossless file was never transcoded from a lossy recording.

Moderators listen, check gospel lyrics/message, verify distribution rights and inspect artwork. Identical approved recording hashes flag duplicate ownership conflicts, but this is not a commercial acoustic fingerprint/copyright database. Reports for secular content, copyright or quality enter the same review queue. Hold/reject removes a release from library playback and commerce. Previously issued streaming tokens must be revoked separately for a full takedown.

## Advertising

The library renders only active, approved, funded campaigns whose start/end dates are current. Create adCampaigns records through trusted admin tooling after advertiser payment and gospel-safe creative review. Fields: active, approved, fundingVerified, title, HTTPS imageURL, HTTPS destinationURL, startsAt/endsAt Firestore timestamps, currency: ZMW, remainingBudgetMinor. No campaigns means no ad is displayed.

Actual revenue requires a trusted advertiser/provider settlement integration. POST raw JSON to /api/ads/settlement with eventId, campaignId, songId, amountMinor, currency: ZMW and settlementReference. Sign the exact raw body using HMAC SHA256 AD_SETTLEMENT_SECRET and send its hex digest in x-alos-signature. Keep this secret server-side. Never call this endpoint from a browser or credit impressions/clicks as settled revenue. Only a verified provider settlement adapter may issue these messages. The endpoint atomically debits a funded campaign budget and records the artist share once. A replay with changed values is rejected.

The artist dashboard subscribes to songs and artistLedger in real time, grouping earnings by currency. Campaign setup, verified settlement integration and provider credentials are still operational requirements, not simulated earnings.
