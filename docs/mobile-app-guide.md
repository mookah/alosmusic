# ALOSMusic — Google Play & Apple App Store Launch Guide

ALOSMusic now includes a production **PWA Manifest** (`public/manifest.json`), **Service Worker** (`public/sw.js`), and an automatic **Install ALOSMusic App** prompt (`ServiceWorkerRegister.tsx`).

---

## Stage 1 — Fast Launch on Google Play (Trusted Web Activity / TWA)
Best for launching on Android across Africa in **days** with a tiny (< 2 MB) download size and 100% shared Next.js codebase:

1. Install Google's Bubblewrap CLI:
   ```bash
   npm i -g @bubblewrap/cli
   ```
2. Generate the Android Play Store bundle (`.aab`) directly from your live PWA manifest:
   ```bash
   bubblewrap init --manifest=https://www.alosmusic.com/manifest.json
   bubblewrap build
   ```
3. Publish your Digital Asset Links file at `public/.well-known/assetlinks.json` using the SHA-256 fingerprint from your Play App Signing key so Chrome removes the address bar completely (full-screen native app feel!).
4. Upload `app-release-bundle.aab` to Google Play Console (`$25` one-time developer fee).

---

## Stage 2 — Flagship Native App for Both Google Play & Apple App Store (React Native / Expo)
Apple App Store **rejects plain WebView wrappers** (App Store Review Guideline 4.2) and requires true native playback controls:

1. **Architecture:** Create an Expo (`npx create-expo-app alosmusic-mobile`) app in a companion repo/workspace connected to your exact same Firebase project (`alosmusic-f5bc9`) and existing `/api/*` endpoints (`/api/track-play`, `/api/download`, `/api/commerce`, `/api/tips`, `/api/assistant`).
2. **Audio Engine:** Use `react-native-track-player` for rock-solid background streaming, iOS Control Center / Lock Screen controls, Android Media Notification, Bluetooth/CarPlay support, and encrypted offline downloads.
3. **Apple App Store Payment Compliance:**
   - Either use **Reader App** entitlement (purchases completed on `www.alosmusic.com` via Mobile Money / Card, unlocked automatically in the iOS app via Firebase Auth), OR integrate **RevenueCat + Apple In-App Purchases** for iOS subscriptions/tips alongside Mobile Money on Android/Web.
4. **Build & Submit:** Use Expo EAS Build (`eas build --platform all`, `eas submit`) to ship directly to Google Play and Apple App Store Connect (`$99/yr` Apple Developer Program).
