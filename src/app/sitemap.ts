import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { getAllLeagues, leagueSlug } from "@/lib/leagues";
import { tipCategories } from "@/config/tip-store";
import { BETTING_COUNTRIES } from "@/config/betting-countries";
import { getBettingSitesForCountry } from "@/lib/betting-sites";
import { getFreeExperts, getRecentWins, getUpcomingMatches } from "@/lib/predictions";
import { getMarketBoardRows } from "@/lib/tip-store";

type Dated = { date?: string | null; league?: string | null };

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function latestDate(rows: Dated[]): string | undefined {
  const today = todayIso();
  let latest: string | undefined;
  for (const row of rows) {
    const d = row.date?.slice(0, 10);
    if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    const capped = d > today ? today : d;
    if (!latest || capped > latest) latest = capped;
  }
  return latest;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const publicStores = tipCategories.filter((cat) => !cat.gated);
  const [recentWins, freeExperts, upcoming, storeRows] = await Promise.all([
    getRecentWins(),
    getFreeExperts(),
    getUpcomingMatches(),
    Promise.all(publicStores.map((cat) => getMarketBoardRows(cat))),
  ]);

  const storeLastmod = new Map<string, string | undefined>(
    publicStores.map((cat, i) => [cat.slug, latestDate(storeRows[i])]),
  );
  const allTipRows: Dated[] = [...recentWins, ...freeExperts, ...upcoming, ...storeRows.flat()];
  const leagueRows = new Map<string, Dated[]>();
  for (const row of allTipRows) {
    if (!row.league) continue;
    const key = leagueSlug(row.league);
    const list = leagueRows.get(key) ?? [];
    list.push(row);
    leagueRows.set(key, list);
  }

  const homeLastmod = latestDate([...freeExperts, ...upcoming, ...recentWins]);
  const accuracyLastmod = latestDate(recentWins);
  const tipsLastmod = latestDate(allTipRows);

  const staticRoutes: {
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
    lastModified?: string;
  }[] = [
    { path: "/", changeFrequency: "daily", priority: 1, lastModified: homeLastmod },
    { path: "/accuracy", changeFrequency: "daily", priority: 0.9, lastModified: accuracyLastmod },
    { path: "/about-us", changeFrequency: "monthly", priority: 0.6 },
    { path: "/contact-us", changeFrequency: "yearly", priority: 0.4 },
    { path: "/our-plans", changeFrequency: "weekly", priority: 0.8 },
    { path: "/leagues", changeFrequency: "daily", priority: 0.9, lastModified: tipsLastmod },
    { path: "/tips-store", changeFrequency: "daily", priority: 0.8, lastModified: tipsLastmod },
    { path: "/best-betting-sites", changeFrequency: "weekly", priority: 0.7 },
    { path: "/predict-win", changeFrequency: "weekly", priority: 0.6 },
    { path: "/how-to-pay", changeFrequency: "monthly", priority: 0.5 },
    { path: "/betting-mistakes", changeFrequency: "monthly", priority: 0.7 },
    { path: "/how-to-bet", changeFrequency: "monthly", priority: 0.7 },
    { path: "/betting-strategies", changeFrequency: "monthly", priority: 0.7 },
    { path: "/punters-guide", changeFrequency: "monthly", priority: 0.6 },
    { path: "/betting-glossary", changeFrequency: "monthly", priority: 0.6 },
    { path: "/rollover-guarantee", changeFrequency: "yearly", priority: 0.5 },
    { path: "/privacy-policy", changeFrequency: "yearly", priority: 0.3 },
    { path: "/terms-and-condition", changeFrequency: "yearly", priority: 0.3 },
    { path: "/refund-policy", changeFrequency: "yearly", priority: 0.3 },
    { path: "/disclaimer", changeFrequency: "yearly", priority: 0.3 },
  ];

  const staticEntries: MetadataRoute.Sitemap = staticRoutes.map(
    ({ path, changeFrequency, priority, lastModified }) => ({
      url: `${siteConfig.url}${path}`,
      ...(lastModified && { lastModified }),
      changeFrequency,
      priority,
    }),
  );

  const leagues = await getAllLeagues();
  const leagueEntries: MetadataRoute.Sitemap = leagues.map((league) => {
    const slug = leagueSlug(league.short_name);
    const lastModified = latestDate(leagueRows.get(slug) ?? []);
    return {
      url: `${siteConfig.url}/leagues/${slug}`,
      ...(lastModified && { lastModified }),
      changeFrequency: "daily",
      priority: 0.7,
    };
  });

  const tipStoreEntries: MetadataRoute.Sitemap = tipCategories.map((cat) => {
    const lastModified = storeLastmod.get(cat.slug);
    return {
      url: `${siteConfig.url}/tip-store/${cat.slug}`,
      ...(lastModified && { lastModified }),
      changeFrequency: "daily",
      priority: 0.6,
    };
  });

  const bettingCountryEntries: MetadataRoute.Sitemap = BETTING_COUNTRIES.map((country) => ({
    url: `${siteConfig.url}/best-betting-sites/${country.slug}`,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const bettingSitesByCountry = await Promise.all(
    BETTING_COUNTRIES.map((country) => getBettingSitesForCountry(country.slug)),
  );
  const bettingSiteEntries: MetadataRoute.Sitemap = BETTING_COUNTRIES.flatMap(
    (country, i) =>
      bettingSitesByCountry[i]
        .filter((site) => site.slug)
        .map((site) => ({
          url: `${siteConfig.url}/best-betting-sites/${country.slug}/${site.slug}`,
          changeFrequency: "weekly" as const,
          priority: 0.5,
        })),
  );

  return [
    ...staticEntries,
    ...leagueEntries,
    ...tipStoreEntries,
    ...bettingCountryEntries,
    ...bettingSiteEntries,
  ];
}
