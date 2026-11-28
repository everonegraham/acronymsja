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

export function DailyStatusBadge() {
  const summary = useDailySummary();

  if (!summary) return null;

  const showSolved = summary.status === "won";
  const showPlayed = summary.status === "lost";
  const showStreak = summary.streak >= 2;

  if (!showSolved && !showPlayed && !showStreak) return null;

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {showSolved && (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-600/20">
          <Check className="h-3 w-3" aria-hidden="true" />
          Solved today
        </span>
      )}
      {showPlayed && (
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 ring-1 ring-slate-300">
          Played today
        </span>
      )}
      {showStreak && (
        <span className="inline-flex items-center rounded-full bg-[#2a4d69]/10 px-2 py-0.5 text-[11px] font-bold text-[#2a4d69] tabular-nums">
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
      className="group inline-flex w-full sm:w-auto min-h-[44px] items-center justify-between sm:justify-start gap-3 rounded-xl border border-[#e0e0e0] bg-white px-3.5 py-2.5 text-left shadow-xs transition hover:border-[#adc2d2] hover:bg-[#f8fafc] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40"
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
            solved
              ? "bg-emerald-50 text-emerald-700"
              : "bg-[#2a4d69]/10 text-[#2a4d69]"
          }`}
        >
          {solved ? (
            <Check className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Target className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
        <span className="flex flex-col min-w-0">
          <span className="text-xs font-bold text-slate-900 leading-tight">
            Daily Puzzle
          </span>
          <span className="text-xs text-slate-600 leading-snug tabular-nums text-pretty">
            {subtitle}
          </span>
        </span>
      </span>
      <ChevronRight
        className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#2a4d69]"
        aria-hidden="true"
      />
    </Link>
  );
}
