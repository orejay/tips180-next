import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock, Sparkles, HelpCircle, ArrowRight, CalendarClock, History } from "lucide-react";
import { JsonLd } from "@/components/seo/json-ld";
import { LastUpdated } from "@/components/seo/last-updated";
import { TipStoreBoard } from "@/components/marketing/tip-store-board";
import { TipsterBadge } from "@/components/marketing/tipster-badge";
import { siteConfig } from "@/config/site";
import { breadcrumbSchema, faqSchema } from "@/lib/schema";
import { getTipCategory, tipCategories } from "@/config/tip-store";
import { getStoreTips, type StoreTipRow } from "@/lib/tip-store";
import { getRecentWins } from "@/lib/predictions";
import { formatLongDate, isoToday, shiftIso } from "@/lib/dates";

type Params = { name: string };

export function generateStaticParams(): Params[] {
  return tipCategories.map((c) => ({ name: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { name } = await params;
  const cat = getTipCategory(name);
  if (!cat) return { title: "Tip Not Found" };
  return {
    title: `${cat.title} Predictions & Tips`,
    description: cat.description,
    alternates: { canonical: `/tip-store/${cat.slug}` },
  };
}

export default async function TipStorePage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { name } = await params;
  const cat = getTipCategory(name);
  if (!cat) notFound();

  const rows = await getStoreTips(cat);
  const url = `${siteConfig.url}/tip-store/${cat.slug}`;
  const dateFilter = cat.slug !== "weekendtip" && cat.slug !== "trendingmatches";
  const today = isoToday();
  const yesterday = shiftIso(today, -1);
  const list = rows ?? [];
  const hasRows = list.length > 0;
  const initialDate = hasRows && dateFilter ? pickInitialDate(list, today) : today;
  const resultsDate = hasRows ? latestResultsDate(list, today) : undefined;
  const recentResults = resultsDate
    ? list.filter((r) => r.date === resultsDate && r.ftscore)
    : [];
  const fallbackWins =
    !hasRows && !cat.gated ? (await getRecentWins()).filter((w) => w.ftscore).slice(0, 10) : [];
  const otherFreeStores = tipCategories.filter((c) => !c.gated && c.slug !== cat.slug);

  const faqs = [
    {
      question: `What are ${cat.title} tips?`,
      answer: cat.description,
    },
    {
      question: `Are ${cat.title} predictions free on Tips180?`,
      answer:
        cat.tier === "Free"
          ? `Yes — ${cat.title} predictions are available free on Tips180, updated daily.`
          : `${cat.title} tips are part of the ${cat.tier} plan. Subscribe to unlock today's selections.`,
    },
  ];

  return (
    <div className="bg-background">
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", url: siteConfig.url },
          { name: "Tips Store", url: `${siteConfig.url}/tips-store` },
          { name: cat.title, url },
        ])}
      />
      <JsonLd data={faqSchema(faqs)} />

      {/* Hero */}
      <div className="relative overflow-hidden bg-linear-to-br from-teal-500 via-cyan-600 to-blue-700 px-4 py-14 text-center text-white lg:py-20">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
        <div className="relative mx-auto max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
            <Sparkles size={13} />
            {cat.tier === "Free" ? "Free daily tips" : `${cat.tier} plan`}
          </span>
          <h1 className="mt-4 text-2xl font-bold lg:text-4xl">{cat.title} Predictions</h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-white/85 lg:text-base">
            {cat.description}
          </p>
        </div>
      </div>

      <div className="mx-auto w-full max-w-5xl px-4 py-10">
        {hasRows ? (
          <>
            <div className="mb-4 flex justify-end">
              <LastUpdated />
            </div>
            {dateFilter && initialDate !== today && (
              <Notice>
                {initialDate > today
                  ? `Today's ${cat.title} tips aren't posted yet. Showing the next tips, for ${formatLongDate(initialDate)}.`
                  : `Today's ${cat.title} tips aren't posted yet. Showing the latest tips, from ${formatLongDate(initialDate)}.`}
              </Notice>
            )}
            <TipStoreBoard rows={list} today={today} initialDate={initialDate} dateFilter={dateFilter} />
            <TipsterBadge category={cat.slug} />
            {resultsDate && recentResults.length > 0 && (
              <ResultsTable
                heading={
                  resultsDate === yesterday
                    ? `Yesterday's ${cat.title} results`
                    : `Latest ${cat.title} results`
                }
                subheading={formatLongDate(resultsDate)}
                rows={recentResults.map((r) => ({
                  key: r.id,
                  name: r.name,
                  tip: r.tip,
                  score: r.ftscore ?? "",
                }))}
              />
            )}
          </>
        ) : cat.gated ? (
          <UnlockPanel title={cat.title} tier={cat.tier} />
        ) : (
          <>
            <Notice>
              New {cat.title} tips haven&apos;t been posted yet. In the meantime, here are our latest
              verified winning tips.
            </Notice>
            {fallbackWins.length > 0 && (
              <ResultsTable
                heading="Latest verified wins"
                subheading="Recent winning tips across all markets"
                withStatus
                rows={fallbackWins.map((w) => ({
                  key: w.id,
                  name: w.name,
                  tip: w.fttip ?? "",
                  score: w.ftscore ?? "",
                  date: w.date,
                }))}
              />
            )}
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {otherFreeStores.map((c) => (
                <Link
                  key={c.slug}
                  href={`/tip-store/${c.slug}`}
                  className="rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary dark:border-white/8 dark:bg-[#18181b]"
                >
                  {c.title} tips
                </Link>
              ))}
            </div>
          </>
        )}

        {/* FAQ */}
        <section className="mt-14">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-teal-500 to-blue-600 text-white">
              <HelpCircle size={17} />
            </span>
            <h2 className="text-xl font-bold text-foreground">{cat.title} — FAQ</h2>
          </div>
          <dl className="space-y-3">
            {faqs.map((faq) => (
              <div
                key={faq.question}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm dark:border-white/8 dark:bg-[#18181b]"
              >
                <dt className="font-semibold text-foreground">{faq.question}</dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-muted">{faq.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}

function pickInitialDate(rows: StoreTipRow[], today: string): string {
  const dates = Array.from(new Set(rows.map((r) => r.date))).sort();
  if (dates.includes(today)) return today;
  const next = dates.find((d) => d > today);
  if (next) return next;
  return dates[dates.length - 1] ?? today;
}

function latestResultsDate(rows: StoreTipRow[], today: string): string | undefined {
  return rows
    .filter((r) => r.ftscore && r.date < today)
    .map((r) => r.date)
    .sort()
    .pop();
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-5 flex items-start gap-2 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-foreground">
      <CalendarClock size={16} className="mt-0.5 shrink-0 text-primary" />
      <span>{children}</span>
    </p>
  );
}

type ResultRow = { key: number; name: string; tip: string; score: string; date?: string };

function ResultsTable({
  heading,
  subheading,
  rows,
  withStatus = false,
}: {
  heading: string;
  subheading: string;
  rows: ResultRow[];
  withStatus?: boolean;
}) {
  return (
    <section className="mt-10">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-teal-500 to-blue-600 text-white">
          <History size={17} />
        </span>
        <div>
          <h2 className="text-xl font-bold text-foreground">{heading}</h2>
          <p className="text-xs text-subtle">{subheading}</p>
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm dark:border-white/8 dark:bg-[#18181b]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-100 bg-stone-50/70 text-left text-[11px] uppercase tracking-wide text-subtle dark:border-white/6 dark:bg-white/5">
                {rows.some((r) => r.date) && <th className="px-4 py-3 font-semibold">Date</th>}
                <th className="px-4 py-3 font-semibold">Match</th>
                <th className="px-4 py-3 font-semibold">Tip</th>
                <th className="px-4 py-3 font-semibold">Final score</th>
                {withStatus && <th className="px-4 py-3 text-right font-semibold">Result</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-b border-stone-50 last:border-0 dark:border-white/5">
                  {r.date && (
                    <td className="px-4 py-3 whitespace-nowrap text-muted">{formatLongDate(r.date.slice(0, 10))}</td>
                  )}
                  <td className="px-4 py-3 font-semibold text-foreground">{r.name}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                      {r.tip || "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-foreground">{r.score}</td>
                  {withStatus && (
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex items-center rounded-full bg-success-soft px-2.5 py-1 text-xs font-bold text-success">
                        Won
                      </span>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function UnlockPanel({ title, tier }: { title: string; tier: string }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm dark:border-white/8 dark:bg-[#18181b]">
      <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-linear-to-br from-teal-500/10 to-blue-600/10 blur-2xl" />
      <div className="relative">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-linear-to-br from-teal-500 to-blue-600 text-white shadow-sm">
          <Lock size={20} />
        </span>
        <h2 className="text-lg font-bold text-foreground">Unlock {title} tips</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          {title} predictions are part of the {tier} plan. Subscribe to view today&apos;s
          expert selections.
        </p>
        <Link
          href="/our-plans"
          className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-linear-to-r from-teal-500 to-blue-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-transform hover:-translate-y-0.5"
        >
          View Plans
          <ArrowRight size={15} />
        </Link>
      </div>
    </div>
  );
}
