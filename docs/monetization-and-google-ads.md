# ALOSMusic — Monetization, Card/Mobile Money & Google Ads Launch Guide

## 1. Activate Live Card & Pan-African Mobile Money (Flutterwave)
1. Sign in to your Flutterwave Dashboard (https://dashboard.flutterwave.com) and complete merchant KYC for Zambia (and additional African countries you target: Kenya, Nigeria, Ghana, South Africa, Tanzania, Uganda).
2. In Vercel -> Project Settings -> Environment Variables (Production), set:
   - `SITE_URL=https://www.alosmusic.com`
   - `FLW_SECRET_KEY=<your FLWSECK-... live secret key>`
   - `FLW_WEBHOOK_SECRET=<your strong random webhook secret hash>`
   - `ARTIST_SHARE_BPS=8000` (80% artist share on Lossless Master sales)
   - `ARTIST_TIP_SHARE_BPS=8500` (85% artist share on "Bless Artist" fan tips)
3. In Flutterwave Dashboard -> Settings -> Webhooks:
   - **URL:** `https://www.alosmusic.com/api/payments/webhook`
   - **Secret Hash:** exact same value as `FLW_WEBHOOK_SECRET` (our webhook verifies both Flutterwave v3 `verif-hash` and v4 `flutterwave-signature`).
4. Redeploy on Vercel. Listeners can now buy HQ Masters and send "Bless Artist" tips using **MTN MoMo, Airtel Money, Zamtel Kwacha, M-Pesa, Ghana/Uganda Mobile Money, Bank Transfer, Visa, and Mastercard**.

## 2. Artist Payouts (Mobile Money & Bank)
- Artists save their Mobile Money or Bank details inside **Artist Studio (`/dashboard`)** and submit withdrawal requests against their available verified balance.
- Admins review and process requests via **`/api/admin/payouts`** and **`/admin`** (recording the Mobile Money/Bank transfer reference and marking requests `paid` or `rejected`).

## 3. Advertise ALOSMusic on Google Ads
Your site now meets Google Ads & AdSense policy requirements (`/privacy`, `/terms`, `/copyright`, `/ads.txt`, `/sitemap.xml`, `/robots.txt`, fast SSR landing pages `/`, `/browse`, `/monetize`, `/song/[id]`, `/artist/[id]`):
1. Create a Google Ads account (https://ads.google.com) and copy your Google Tag ID (`AW-XXXXXXXXXX`).
2. Add `NEXT_PUBLIC_GOOGLE_ADS_ID=AW-XXXXXXXXXX` (and optional `NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL`) to Vercel Environment Variables and redeploy.
3. Recommended high-ROI Google Ads campaigns for Africa:
   - **Listener Search Campaign:** Target `"Zambia gospel music"`, `"African gospel songs"`, `"worship songs mp3"`, `"stream gospel music"` -> send traffic to `https://www.alosmusic.com/browse` and top `/song/[id]` pages.
   - **Artist Acquisition Campaign:** Target `"upload gospel music Africa"`, `"earn from gospel music"`, `"sell music mobile money"` -> send traffic directly to `https://www.alosmusic.com/monetize`!
4. Keep `NEXT_PUBLIC_ADSENSE_PUBLISHER_ID` and `NEXT_PUBLIC_ADSENSE_DISPLAY_SLOT` set so organic + Google Ads traffic also earns display revenue.

## 4. Optional: Upgrade ALOS AI Chatbot to Gemini 2.5 Flash
- Set `GEMINI_API_KEY` in Vercel Environment Variables to upgrade the built-in ALOS AI assistant (`/api/assistant`) from its zero-key expert engine to live Gemini 2.5 Flash responses.
