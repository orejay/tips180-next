/**
 * Central site configuration. Single source of truth for branding, URLs and
 * locale so SEO metadata, schema and sitemaps stay consistent everywhere.
 */
export const siteConfig = {
  name: "Tips180",
  shortName: "Tips180",
  // Production origin. Used to build absolute URLs for canonical tags, sitemap,
  // robots and JSON-LD. Override per-environment via NEXT_PUBLIC_SITE_URL.
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.tips180.com",
  // BCP-47 locale. Nigerian English is the primary audience (SEO master plan).
  locale: "en-NG",
  description:
    "Tips180 is one of the most accurate football prediction sites, providing free and premium football tips, correct scores and accumulators across every market.",
  // Backend API base. The app now consumes the resource-based v2 routes, so the
  // base must include /api/v2 (paths are passed as e.g. "tips/free-experts").
  // Override via NEXT_PUBLIC_API_URL.
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "https://www.tips180.com/api/v2",
  // Payment provider public keys (safe to expose). Verification + the actual
  // upgrade happen server-side against the backend, which holds the secret keys.
  paystackKey: process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY ?? "",
  flutterwaveKey: process.env.NEXT_PUBLIC_FLUTTERWAVE_PUBLIC_KEY ?? "",
  // Google Ads conversion tag (ported from the legacy app). Optional GA4 too.
  googleAdsId: process.env.NEXT_PUBLIC_GOOGLE_ADS_ID ?? "AW-17670030360",
  ga4Id: process.env.NEXT_PUBLIC_GA4_ID ?? "",
  ogImage: "/og.png",
  twitter: "@tips180",
  links: {
    twitter: "https://twitter.com/tips180",
    instagram: "https://www.instagram.com/tips180com",
    facebook: "https://www.facebook.com/tips180dotcom",
    telegram: "https://t.me/tips1800",
  },
} as const;

export type SiteConfig = typeof siteConfig;
