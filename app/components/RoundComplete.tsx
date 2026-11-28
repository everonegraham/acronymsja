"use client";

import Link from "next/link";
import { RotateCcw, Target, Trophy } from "lucide-react";
import { scoreBlurb } from "../lib/games";
import Confetti from "./Confetti";

interface RoundCompleteProps {
  score: number;
  total: number;
  onRestart: () => void;
  restartId: string;
}

export default function RoundComplete({
  score,
  total,
  onRestart,
  restartId,
}: RoundCompleteProps) {
  const isPerfect = score === total && total > 0;
  const blurb = scoreBlurb(score, total);

  return (
    <div className="animate-fade-in w-full max-w-xl mx-auto py-8 text-center space-y-6">
      {isPerfect && <Confetti />}
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2a4d69]/10 text-[#2a4d69]">
        <Trophy className="h-7 w-7" aria-hidden="true" />
      </div>
      <div className="space-y-2" role="status" aria-live="polite">
        <p className="font-mono text-[11px] font-bold text-[#2a4d69] uppercase tracking-widest">
          Round Complete
        </p>
        <h1 className="font-display tabular-nums text-4xl sm:text-5xl font-black tracking-tight text-slate-900">
          {score} / {total}
        </h1>
        <p className="text-sm text-slate-600 text-pretty">{blurb}</p>
      </div>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <button
          type="button"
          onClick={onRestart}
          className="inline-flex w-full sm:w-auto min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#2a4d69] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#1d354b] transition active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40"
          id={restartId}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Play Again
        </button>
        <Link
          href="/games/daily"
          className="inline-flex w-full sm:w-auto min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#e0e0e0] bg-white px-6 py-2.5 text-xs font-bold text-slate-700 hover:border-[#adc2d2] hover:bg-slate-50 transition active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40"
        >
          <Target className="h-3.5 w-3.5 text-[#2a4d69]" aria-hidden="true" />
          Try Daily Puzzle
        </Link>
      </div>
    </div>
  );
}
