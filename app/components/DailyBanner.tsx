"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, Target } from "lucide-react";
import { computeStreak, jamaicaDayKey, type DailyStatus } from "../lib/daily";

interface DailySummary {
  status: DailyStatus | null;
  streak: number;
}

// Read one day's validated status from localStorage. Returns null when missing,
// blocked, or malformed.
function readSavedStatus(dayKey: string): DailyStatus | null {
  try {
    const raw = localStorage.getItem(`acronyms-daily-v2-${dayKey}`);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      "entryId" in parsed &&
      "guesses" in parsed &&
      "status" in parsed &&
      typeof parsed.entryId === "string" &&
      Array.isArray(parsed.guesses) &&
      (parsed.status === "playing" ||
        parsed.status === "won" ||
        parsed.status === "lost")
    ) {
      return parsed.status;
    }
    return null;
  } catch {
    return null;
  }
}

function useDailySummary(): DailySummary | null {
  const [summary, setSummary] = useState<DailySummary | null>(null);

  useEffect(() => {
    const today = jamaicaDayKey(new Date());
    const status = readSavedStatus(today);
    const streak = computeStreak(today, readSavedStatus);
    // Date- and storage-derived state is only knowable on the client after mount,
    // so setting it here avoids SSR/client hydration mismatches.
    /* eslint-disable react-hooks/set-state-in-effect */
    setSummary({ status, streak });
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  return summary;
}

interface DailyStatusBadgeProps {
  variant?: "light" | "dark";
}

export function DailyStatusBadge({ variant = "light" }: DailyStatusBadgeProps) {
  const summary = useDailySummary();

  if (!summary) return null;

  const showSolved = summary.status === "won";
  const showPlayed = summary.status === "lost";
  const showStreak = summary.streak >= 2;

  if (!showSolved && !showPlayed && !showStreak) return null;

  const isDark = variant === "dark";

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {showSolved && (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${
            isDark
              ? "bg-[#81b29a]/25 text-[#e6f5ed] ring-[#81b29a]/45"
              : "bg-[#eef5f1] text-[#245a44] ring-[#81b29a]/40 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-400/30"
          }`}
        >
          <Check className="h-3 w-3" aria-hidden="true" />
          Solved today
        </span>
      )}
      {showPlayed && (
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${
            isDark
              ? "bg-white/15 text-white ring-white/25"
              : "bg-slate-100 text-slate-700 ring-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/40"
          }`}
        >
          Played today
        </span>
      )}
      {showStreak && (
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
            isDark
              ? "bg-white/15 text-white ring-1 ring-white/25"
              : "bg-[#2a4d69]/10 text-[#2a4d69] dark:bg-[#81b29a]/20 dark:text-[#bfe0cf]"
          }`}
        >
          {summary.streak}-day streak
        </span>
      )}
    </span>
  );
}

export default function DailyBanner() {
  const summary = useDailySummary();

  let subtitle = "Guess today's Jamaican acronym";
  if (summary) {
    if (summary.status === "won") {
      subtitle =
        summary.streak >= 2
          ? `Solved today · ${summary.streak}-day streak`
          : "Solved today · Come back tomorrow";
    } else if (summary.status === "lost") {
      subtitle = "Played today · View today's answer";
    } else if (summary.streak >= 2) {
      subtitle = `${summary.streak}-day streak — play today's puzzle`;
    } else if (summary.status === "playing") {
      subtitle = "In progress — finish today's puzzle";
    }
  }

  const solved = summary?.status === "won";

  return (
    <Link
      href="/games/daily"
      id="home-daily-banner"
      className="surface-card surface-card-interactive group inline-flex w-full sm:w-auto min-h-[44px] items-center justify-between sm:justify-start gap-3 rounded-xl px-3.5 py-2.5 sm:px-4 sm:py-3 ring-1 ring-[#2a4d69]/10 dark:ring-white/10 shadow-[var(--shadow-card)] pointer-fine:hover:shadow-[var(--shadow-card-hover)] text-left transition-[transform,translate,scale,box-shadow,background-color] duration-150 ease-[var(--ease-ui)] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/60"
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-xs transition-[background-color,color] duration-150 ${
            solved
              ? "bg-[#eef5f1] text-[#245a44] ring-1 ring-[#81b29a]/40 dark:bg-emerald-950/60 dark:text-[#81b29a]"
              : "bg-gradient-to-tr from-[#2a4d69] to-[#1a354c] text-[#81b29a]"
          }`}
        >
          {solved ? (
            <Check className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Target className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
        <span className="flex flex-col min-w-0">
          <span className="font-display text-xs font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
            Daily Puzzle
          </span>
          <span className="text-xs text-slate-600 dark:text-slate-300 leading-snug tabular-nums text-pretty">
            {subtitle}
          </span>
        </span>
      </span>
      <ChevronRight
        className="h-4 w-4 -mr-0.5 shrink-0 text-slate-400 dark:text-slate-400 transition-[transform,translate,color] duration-150 ease-[var(--ease-ui)] group-hover:translate-x-0.5 group-hover:text-[#2a4d69] dark:group-hover:text-[#81b29a]"
        aria-hidden="true"
      />
    </Link>
  );
}
