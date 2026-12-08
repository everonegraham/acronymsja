"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Award, ChevronRight, RotateCcw, Target, Trophy } from "lucide-react";
import { scoreBlurb } from "../lib/games";
import Confetti from "./Confetti";

export interface MissedEntry {
  id: string;
  acronym: string;
  fullName: string;
}

interface RoundCompleteProps {
  score: number;
  total: number;
  onRestart: () => void;
  restartId: string;
  missed?: MissedEntry[];
  bestScore?: number | null;
  isNewBest?: boolean;
}

export default function RoundComplete({
  score,
  total,
  onRestart,
  restartId,
  missed,
  bestScore,
  isNewBest = false,
}: RoundCompleteProps) {
  const isPerfect = score === total && total > 0;
  const blurb = scoreBlurb(score, total);
  const restartRef = useRef<HTMLButtonElement | null>(null);

  // Move keyboard focus to Play Again when a round finishes so keyboard users
  // aren't dropped onto <body> after the active question unmounts.
  useEffect(() => {
    restartRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="animate-fade-in w-full max-w-xl mx-auto py-8 text-center space-y-6">
      {isPerfect && <Confetti />}
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2a4d69]/10 text-[#2a4d69] dark:bg-[#2a4d69]/40 dark:text-[#8ab8dc]">
        <Trophy className="h-7 w-7" aria-hidden="true" />
      </div>
      <div className="space-y-2" role="status" aria-live="polite" aria-atomic="true">
        <p className="font-mono text-[11px] font-bold text-[#2a4d69] dark:text-[#81b29a] uppercase tracking-widest">
          Round Complete
        </p>
        <h1 className="font-display tabular-nums text-4xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-slate-100">
          <span aria-hidden="true">
            {score} / {total}
          </span>
          <span className="sr-only">
            {score} out of {total}
          </span>
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 text-pretty">{blurb}</p>
        {bestScore != null && (
          <p className="pt-1">
            {isNewBest ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef5f1] px-3 py-1 text-xs font-bold text-[#245a44] ring-1 ring-[#81b29a]/40 dark:bg-emerald-950/60 dark:text-[#81b29a] dark:ring-[#81b29a]/35">
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                New personal best!
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400 tabular-nums">
                <span aria-hidden="true">
                  Personal best: {bestScore}/{total}
                </span>
                <span className="sr-only">
                  Personal best: {bestScore} out of {total}.
                </span>
              </span>
            )}
          </p>
        )}
      </div>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <button
          ref={restartRef}
          type="button"
          onClick={onRestart}
          className="inline-flex w-full sm:w-auto min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#2a4d69] pl-5 pr-6 py-2.5 text-xs font-bold text-white hover:bg-[#1d354b] dark:bg-[#2a4d69] dark:hover:bg-[#355f80] transition-[background-color,transform,scale,box-shadow] duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#8ab8dc]/60"
          id={restartId}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Play Again
        </button>
        <Link
          href="/games/daily"
          className="inline-flex w-full sm:w-auto min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#e0e0e0] bg-white pl-5 pr-6 py-2.5 text-xs font-bold text-slate-700 hover:border-[#adc2d2] hover:bg-slate-50 dark:border-white/12 dark:bg-[#15202b] dark:text-slate-200 dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] transition-[background-color,border-color,color,transform,scale,box-shadow] duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
        >
          <Target className="h-3.5 w-3.5 text-[#2a4d69] dark:text-[#81b29a]" aria-hidden="true" />
          Try Daily Puzzle
        </Link>
      </div>

      {missed && missed.length > 0 && (
        <div className="surface-card rounded-2xl text-left overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/8 px-5 py-3.5">
            <h2 className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
              Review what you missed
            </h2>
            <span className="font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
              {missed.length} {missed.length === 1 ? "entry" : "entries"}
            </span>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-white/8">
            {missed.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/?id=${encodeURIComponent(item.id)}`}
                  className="group flex min-h-[44px] items-center justify-between gap-3 px-5 py-3 transition-[background-color,transform,scale] duration-150 hover:bg-slate-50/80 dark:hover:bg-white/5 active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#8ab8dc]/60"
                >
                  <span className="min-w-0 flex flex-col gap-0.5">
                    <span className="font-display text-sm font-black tracking-tight text-slate-900 dark:text-slate-100 group-hover:text-[#2a4d69] dark:group-hover:text-[#8ab8dc] transition-colors duration-150">
                      {item.acronym}
                    </span>
                    <span className="text-xs text-slate-600 dark:text-slate-300 leading-snug text-pretty">
                      {item.fullName}
                    </span>
                  </span>
                  <ChevronRight
                    className="h-4 w-4 -mr-0.5 shrink-0 text-slate-400 dark:text-slate-400 transition-[transform,translate,color] duration-150 ease-[var(--ease-ui)] group-hover:translate-x-0.5 group-hover:text-[#2a4d69] dark:group-hover:text-[#8ab8dc]"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
