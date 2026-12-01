import "./globals.css";
import "./music.css";
import "./coverflow.css";
import "./platform.css";
import "./plum-theme.css";
import type { Metadata, Viewport } from "next";
import PlayerProvider from "@/components/Player/PlayerProvider";
import Script from "next/script";
import { adsensePublisherId } from "@/lib/adsense";
import {
  getSiteUrl,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
  websiteJsonLd,
} from "@/lib/seo";

const siteUrl = getSiteUrl();
const googleAdsId = /^AW-[A-Za-z0-9-]+$/.test(
  process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || "",
)
  ? process.env.NEXT_PUBLIC_GOOGLE_ADS_ID
  : "";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${SITE_NAME} — ${SITE_TAGLINE}`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "ALOSMusic",
    "African gospel music",
    "Zambia gospel music",
    "stream gospel music Africa",
    "Afro gospel",
    "worship music",
    "praise songs",
    "independent gospel artists",
    "buy gospel music mobile money",
  ],
  alternates: {
    canonical: "/",
  },
  manifest: "/manifest.json",
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    url: siteUrl,
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/icon-512.png",
        width: 512,
        height: 512,
        alt: "ALOSMusic — Africa's Leading Gospel Music Streaming Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images: ["/icon-512.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: "#34162c",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const schema = websiteJsonLd();

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap"
        />
        <link rel="apple-touch-icon" href="/icon-192.png" />
        {adsensePublisherId && (
          <meta name="google-adsense-account" content={adsensePublisherId} />
        )}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      </head>
      <body className="bg-black font-sans text-white antialiased">
        {adsensePublisherId && (
          <Script
            id="google-adsense"
            async
            strategy="afterInteractive"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsensePublisherId}`}
            crossOrigin="anonymous"
          />
        )}
        {googleAdsId && (
          <>
            <Script
              id="google-ads-tag"
              async
              strategy="afterInteractive"
              src={`https://www.googletagmanager.com/gtag/js?id=${googleAdsId}`}
            />
            <Script id="google-ads-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${googleAdsId}');`}
            </Script>
          </>
        )}
        <PlayerProvider>{children}</PlayerProvider>
      </body>
    </html>
  );
}
