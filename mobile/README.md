# ALOSMusic Mobile App (Google Play & Apple App Store)

Native React Native (Expo) app for **Android** and **iOS** powered by your live ALOSMusic backend (`https://www.alosmusic.com`).

## Features Included
- **Background Audio Streaming** (`expo-av` with iOS `UIBackgroundModes: ["audio"]` & Android `FOREGROUND_SERVICE_MEDIA_PLAYBACK`)
- **Verified 30-Second Play Tracking** wired directly to `/api/track-play`
- **5-Tab Native Navigation:** Home, Browse/Search, Top 30 Charts, Saved Library, Creator Studio + **ALOS AI**
- **Instant MP3 Downloads** (`/api/download?mode=url`) & **Apple Reader-App Compliant Web Checkout** for Card & Pan-African Mobile Money HQ Masters and Fan Blessings
- **Universal Links / App Links** for `https://www.alosmusic.com/song/*` and `/artist/*`

## Run Locally on Your Phone (Expo Go)
```bash
cd mobile
npm install
npx expo start
```
Scan the QR code with **Expo Go** (Android / iPhone) to test immediately! To point to your local PC server instead of live `www.alosmusic.com`, set:
```bash
EXPO_PUBLIC_API_URL=http://192.168.1.151:3001 npx expo start
```

## Build for Google Play & Apple App Store (EAS Build)
```bash
npm install -g eas-cli
cd mobile
eas login
eas build:configure

# Android Preview APK (direct install on any Android phone)
npm run build:android:preview

# Google Play Store (.aab)
npm run build:android:store

# Apple App Store (.ipa)
npm run build:ios:store
```
