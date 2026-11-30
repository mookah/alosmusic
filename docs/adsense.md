# Google AdSense setup

1. In AdSense, add `alosmusic.com` under Sites and copy your publisher ID (`ca-pub-` followed by 16 digits).
2. Set `NEXT_PUBLIC_ADSENSE_PUBLISHER_ID` in the site's hosting environment and `.env.local` for local development.
3. For a manual banner on Home and Browse, create a responsive display ad unit under Ads → By ad unit. Set its ten-digit ID as `NEXT_PUBLIC_ADSENSE_DISPLAY_SLOT`. The publisher ID alone also supports Auto ads when enabled in AdSense.
4. Rebuild and deploy the website after setting these variables. Restart the development server after local changes.
5. Check `https://alosmusic.com/ads.txt`: it must contain your publisher's Google seller record. The application generates this from the same publisher ID.
6. Complete Google's site review and enable the desired formats in AdSense. Exclude account, upload, checkout and moderation pages from Auto ads in the AdSense dashboard.

The script loads once through Next.js. The manual banner waits for a nonzero container width, requests once per rendered element, and creates a fresh placement on navigation. Missing or invalid IDs leave AdSense disabled. Existing direct sponsorship banners remain separate.

AdSense reports and payments are managed by Google. This integration does not credit the site's artist earnings ledger for AdSense impressions or clicks.

References: [Connect your site](https://support.google.com/adsense/answer/7584263), [Responsive ad code](https://support.google.com/adsense/answer/9183363), [ads.txt guide](https://support.google.com/adsense/answer/12171612).
