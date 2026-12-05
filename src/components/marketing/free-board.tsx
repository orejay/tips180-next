"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Trophy, Store, ChevronRight, ArrowRight, Lock } from "lucide-react";
import { formatDayMonth } from "@/lib/predictions";
import { leagueLogo } from "@/lib/leagues";
import { bookieLogo, type Booking } from "@/lib/bookings";
import type { BoardRow } from "@/lib/tip-store";
import type { TipTier } from "@/config/tip-store";
import { LeagueBadge } from "@/components/marketing/league-badge";
import { LeagueNameRow } from "@/components/marketing/league-name-row";
import { LeagueLogo } from "@/components/marketing/league-logo";
import { BookingCodeCard } from "@/components/marketing/booking-code-card";

export type BoardStore = {
  key: string;
  label: string;
  rows: BoardRow[];
  locked: boolean;
  tier: TipTier;
};

const DAY_LABELS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** Local YYYY-MM-DD (avoids the UTC offset shifting the day). */
function toDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(base: Date, n: number): Date {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  d.setDate(d.getDate() + n);
  return d;
}

/** Heading prefix relative to today, matching the reference design. */
function getHeading(dateStr: string): string {
  const today = toDateString(new Date());
  const yesterday = toDateString(addDays(new Date(), -1));
  const tomorrow = toDateString(addDays(new Date(), 1));
  const formatted = new Date(`${dateStr}T12:00:00`).toLocaleDateString(
    "en-GB",
    {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    },
  );
  if (dateStr === today) return `Today's Predictions — ${formatted}`;
  if (dateStr === yesterday) return `Yesterday's Predictions — ${formatted}`;
  if (dateStr === tomorrow) return `Tomorrow's Predictions — ${formatted}`;
  return `Predictions — ${formatted}`;
}

export function FreeBoard({
  stores,
  topLeagues,
  allStores,
  lastUpdated,
  bookings,
  tipsterBadge,
}: {
  stores: BoardStore[];
  topLeagues: {
    name: string;
    href: string;
    shortName: string;
    logo?: string | null;
  }[];
  allStores: { title: string; slug: string }[];
  lastUpdated: ReactNode;
  /** Today/yesterday/tomorrow booking codes — the one shown follows whichever
   *  date pill is selected, matching the legacy site's behavior. */
  bookings: { today: Booking | null; yesterday: Booking | null; tomorrow: Booking | null };
  tipsterBadge?: ReactNode;
}) {
  const sectionRef = useRef<HTMLElement>(null);

  const [selectedKey, setSelectedKey] = useState<string>(
    stores[0]?.key ?? "free",
  );

  // The board is server-rendered/ISR for SEO and has no access to the visitor's
  // session, so gated pills (BTTS, Weekend Tips, 2 Odds) always ship `locked:
  // true`. Re-check each one client-side against the real session cookie so a
  // signed-in subscriber sees their unlocked tips instead of a paywall for a
  // plan they already have.
  const [unlocked, setUnlocked] = useState<Record<string, BoardRow[]>>({});
  useEffect(() => {
    const lockedKeys = stores.filter((s) => s.locked).map((s) => s.key);
    if (lockedKeys.length === 0) return;
    let cancelled = false;
    lockedKeys.forEach((key) => {
      fetch(`/store-preview?cat=${encodeURIComponent(key)}`)
        .then((r) => r.json())
        .then((d: { rows: BoardRow[] | null }) => {
          if (!cancelled && Array.isArray(d.rows)) {
            setUnlocked((prev) => ({ ...prev, [key]: d.rows as BoardRow[] }));
          }
        })
        .catch(() => {});
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stores is stable per mount
  }, []);

  const effectiveStores = stores.map((s) =>
    s.locked && unlocked[s.key] ? { ...s, locked: false, rows: unlocked[s.key] } : s,
  );
  // Always starts on today's date so server and client render identically —
  // a ?date= param (from the header's day links) is picked up client-side
  // after mount instead, to avoid a hydration mismatch against the static/ISR
  // shell (which has no way to know the requested date at build/revalidate time).
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    toDateString(new Date()),
  );

  // ±3 days around today, like the referenced date picker.
  const days = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => addDays(today, i - 3));
  }, []);

  useEffect(() => {
    const date = new URLSearchParams(window.location.search).get("date");
    // Only ever select one of the pills already on screen — never a date
    // outside the visible ±3 day window.
    if (!date || !days.some((d) => toDateString(d) === date)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading external (URL) state
    setSelectedDate(date);
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- days is stable per mount; only run once
  }, []);

  const activeStore = effectiveStores.find((s) => s.key === selectedKey) ?? effectiveStores[0];
  const rows = activeStore.rows.filter((r) => r.date === selectedDate);

  // Booking code follows the selected date pill — only today/yesterday/tomorrow
  // have a bucket (matching the legacy site); any other date in the ±3 day
  // picker shows no booking code.
  const activeBooking = (() => {
    if (selectedDate === toDateString(new Date())) return bookings.today;
    if (selectedDate === toDateString(addDays(new Date(), -1))) return bookings.yesterday;
    if (selectedDate === toDateString(addDays(new Date(), 1))) return bookings.tomorrow;
    return null;
  })();

  return (
    <section id="free-tips" ref={sectionRef} className="mx-auto w-full max-w-6xl px-4 py-12">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-6 lg:gap-8">
        {/* ── Left rail (after the predictions table on mobile) ────── */}
        <aside className="order-2 space-y-5 lg:order-1 lg:col-span-2">
          <TopLeaguesCard leagues={topLeagues} />
          <AllStoresCard stores={allStores} />
        </aside>

        {/* ── Main column ───────────────────────────────── */}
        <div className="order-1 lg:order-2 lg:col-span-4">
          <div className="mb-5 flex flex-col items-center gap-1.5 text-center">
            <h2 className="text-xl font-bold text-foreground lg:text-2xl">
              {getHeading(selectedDate)}
            </h2>
            {lastUpdated}
          </div>

          {/* Date selector */}
          <div className="mb-4 flex flex-wrap justify-center gap-2">
            {days.map((date) => {
              const ds = toDateString(date);
              const isSelected = ds === selectedDate;
              const isToday = ds === toDateString(new Date());
              const label = isToday ? "TODAY" : DAY_LABELS[date.getDay()];
              return (
                <button
                  key={ds}
                  type="button"
                  onClick={() => setSelectedDate(ds)}
                  className={
                    isSelected
                      ? "flex min-w-17 flex-col items-center rounded-xl border border-transparent bg-linear-to-br from-teal-500 to-blue-600 px-4 py-2 text-white shadow-md shadow-blue-500/20"
                      : "flex min-w-17 flex-col items-center rounded-xl border border-stone-200 bg-white px-4 py-2 text-muted transition-colors hover:border-teal-400 hover:text-foreground dark:border-white/10 dark:bg-[#18181b] dark:hover:border-teal-600"
                  }
                >
                  <span className="text-[11px] font-bold leading-tight tracking-wide">
                    {label}
                  </span>
                  <span className="mt-0.5 text-[13px] font-semibold leading-tight">
                    {date.getDate()} {MONTH_LABELS[date.getMonth()]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mx-auto mb-5 h-px w-full max-w-md bg-stone-200 dark:bg-white/10" />

          {/* Store pills */}
          <div className="mb-5 flex flex-wrap justify-center gap-2">
            {effectiveStores.map((s) => {
              const active = s.key === selectedKey;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSelectedKey(s.key)}
                  className={
                    active
                      ? "inline-flex items-center gap-1.5 rounded-lg bg-linear-to-r from-teal-500 to-blue-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm"
                      : "inline-flex items-center gap-1.5 rounded-lg bg-stone-100 px-3.5 py-2 text-sm font-medium text-muted transition-colors hover:bg-teal-50 hover:text-teal-700 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-teal-950/40 dark:hover:text-teal-300"
                  }
                >
                  {s.locked && <Lock size={12} className="shrink-0" />}
                  {s.label}
                </button>
              );
            })}
            <a
              href="#all-tip-stores"
              className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-3.5 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 dark:bg-white/5"
            >
              View More Stores
              <ArrowRight size={14} />
            </a>
          </div>

          {/* Predictions / unlock panel */}
          {activeStore.locked ? (
            <UnlockPanel label={activeStore.label} tier={activeStore.tier} />
          ) : (
            <>
              <PredictionTable rows={rows} />
              {activeStore.key === "free" && (
                <>
                  {rows.length > 0 && activeBooking && (
                    <div className="mt-4">
                      <BookingCodeCard
                        booking={activeBooking}
                        logo={bookieLogo(activeBooking.bookie)}
                      />
                    </div>
                  )}
                  {tipsterBadge}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/* ── Left-rail cards ───────────────────────────────────── */

function TopLeaguesCard({
  leagues,
}: {
  leagues: {
    name: string;
    href: string;
    shortName: string;
    logo?: string | null;
  }[];
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm dark:border-white/8 dark:bg-[#18181b]">
      <div className="flex items-center gap-2.5 border-b border-stone-100 px-4 py-3.5 dark:border-white/6">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-linear-to-br from-teal-500 to-blue-600 text-white">
          <Trophy size={15} />
        </span>
        <h3 className="font-bold text-foreground">Top Football Leagues</h3>
      </div>
      <ul className="p-2">
        {leagues.map((l) => (
          <li key={l.name}>
            <Link
              href={l.href}
              className="group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-stone-50 hover:text-foreground dark:hover:bg-white/5"
            >
              <span className="flex items-center gap-2">
                <LeagueLogo
                  src={l.logo ?? leagueLogo(l.shortName)}
                  alt={`${l.name} logo`}
                  size={18}
                />
                {l.name}
              </span>
              <ChevronRight
                size={15}
                className="shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
              />
            </Link>
          </li>
        ))}
      </ul>
      <div className="px-2 pb-2">
        <Link
          href="/leagues"
          className="flex items-center justify-center gap-1.5 rounded-xl bg-stone-50 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-stone-100 dark:bg-white/5 dark:hover:bg-white/10"
        >
          View More Leagues
          <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );
}

function AllStoresCard({
  stores,
}: {
  stores: { title: string; slug: string }[];
}) {
  return (
    <div
      id="all-tip-stores"
      className="scroll-mt-28 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm dark:border-white/8 dark:bg-[#18181b]"
    >
      <div className="flex items-center gap-2.5 border-b border-stone-100 px-4 py-3.5 dark:border-white/6">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-linear-to-br from-orange-500 to-rose-500 text-white">
          <Store size={15} />
        </span>
        <h3 className="font-bold text-foreground">All Tip Stores</h3>
      </div>
      <ul className="max-h-115 space-y-0.5 overflow-y-auto p-2">
        {stores.map((s) => (
          <li key={s.slug}>
            <Link
              href={`/tip-store/${s.slug}`}
              className="group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-stone-50 hover:text-foreground dark:hover:bg-white/5"
            >
              <span>{s.title}</span>
              <ChevronRight
                size={15}
                className="shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-orange-500"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Unlock panel (gated markets) ──────────────────────── */

function UnlockPanel({ label, tier }: { label: string; tier: TipTier }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-stone-200 bg-white py-12 text-center dark:border-white/8 dark:bg-[#18181b]">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-linear-to-br from-teal-500 to-blue-600 text-white">
        <Lock size={20} />
      </span>
      <h3 className="text-lg font-bold text-foreground">Unlock {label} tips</h3>
      <p className="mx-auto max-w-md px-4 text-sm text-muted">
        {label} predictions are part of the {tier} plan. Subscribe to view
        today&apos;s expert selections.
      </p>
      <Link
        href="/our-plans"
        className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-linear-to-r from-teal-500 to-blue-600 px-6 py-2.5 text-sm font-bold text-white transition-transform hover:-translate-y-0.5"
      >
        View Plans
        <ArrowRight size={15} />
      </Link>
    </div>
  );
}

/* ── Prediction table ──────────────────────────────────── */

function PredictionTable({ rows }: { rows: BoardRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="rounded-2xl border border-stone-200 bg-white py-12 text-center text-base font-medium text-muted dark:border-white/8 dark:bg-[#18181b]">
        Sorry, tips aren&apos;t available for this date. Please check back
        later.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm dark:border-white/8 dark:bg-[#18181b]">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-stone-100 bg-stone-50/70 text-left text-[11px] uppercase tracking-wide text-subtle dark:border-white/6 dark:bg-white/5">
              <th className="px-4 py-3 text-center font-semibold">League</th>
              <th className="px-4 py-3 font-semibold">Match</th>
              <th className="px-4 py-3 font-semibold">Tip</th>
              <th className="px-4 py-3 text-right font-semibold">Odds</th>
              <th className="px-4 py-3 text-right font-semibold">Score</th>
            </tr>
          </thead>
          {rows.map((row) => (
          <tbody key={row.id} className="border-b border-stone-50 last:border-0 dark:border-white/5">
              <tr
                className="transition-colors hover:bg-stone-50/70 dark:hover:bg-white/5"
              >
                <td className="px-4 py-3 text-center align-middle">
                  <LeagueBadge league={row.league} />
                </td>
                <td className="px-4 py-3 align-middle">
                  <p className="font-semibold leading-snug text-foreground">
                    {row.name}
                  </p>
                  <p className="mt-0.5 text-xs text-subtle">
                    {formatDayMonth(row.date)}
                    {row.time ? ` · ${row.time}` : ""}
                  </p>
                </td>
                <td className="px-4 py-3 align-middle">
                  <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                    {row.tip || "—"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right align-middle whitespace-nowrap">
                  <span className="inline-flex items-center rounded-full bg-stone-800 px-2.5 py-1 text-xs font-bold text-white dark:bg-zinc-700">
                    {row.odds || "—"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right align-middle whitespace-nowrap">
                  <span className="inline-flex items-center rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white dark:bg-emerald-700">
                    {row.ftscore || "?-?"}
                  </span>
                </td>
              </tr>
              <LeagueNameRow league={row.league} colSpan={5} />
          </tbody>
        ))}
        </table>
      </div>
    </div>
  );
}
