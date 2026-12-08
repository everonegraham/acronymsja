"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Bookmark,
  Brain,
  Puzzle,
  Target,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { acronymsData } from "../lib/acronyms";
import { filterPlayableEntries } from "../lib/games";
import {
  filterSavedEntries,
  getSavedIdsServerSnapshot,
  getSavedIdsSnapshot,
  subscribeSaved,
} from "../lib/saved";
import { DailyStatusBadge } from "./DailyBanner";

interface GameMeta {
  href: string;
  id: string;
  title: string;
  tagline: string;
  description: string;
  icon: LucideIcon;
}

interface PracticeGameMeta extends GameMeta {
  iconTint: string;
}

const DAILY_GAME: GameMeta = {
  href: "/games/daily",
  id: "game-card-daily",
  title: "Daily Puzzle",
  tagline: "Hardcore",
  description:
    "One acronym a day, the same for everyone. Just a clue, with no letters or blanks. Three guesses to name it.",
  icon: Target,
};

const PRACTICE_GAMES: PracticeGameMeta[] = [
  {
    href: "/games/quiz",
    id: "game-card-quiz",
    title: "Quiz",
    tagline: "Multiple choice",
    description:
      "We show you a Jamaican acronym — pick what it stands for from four options. Ten questions a round.",
    icon: Brain,
    iconTint: "bg-[#2a4d69]/10 text-[#2a4d69] dark:bg-[#2a4d69]/40 dark:text-[#8ab8dc]",
  },
  {
    href: "/games/guess",
    id: "game-card-guess",
    title: "Guess",
    tagline: "Fill in the blanks",
    description:
      "We hide a letter or two of an acronym — read the clue and fill in what's missing, with the full name if you get stuck.",
    icon: Puzzle,
    iconTint: "bg-[#eef5f1] text-[#245a44] ring-1 ring-[#81b29a]/35 dark:bg-emerald-950/60 dark:text-[#81b29a]",
  },
];

export default function Games() {
  const DailyIcon = DAILY_GAME.icon;
  const savedIds = useSyncExternalStore(
    subscribeSaved,
    getSavedIdsSnapshot,
    getSavedIdsServerSnapshot,
  );
  const savedCount = useMemo(
    () => filterPlayableEntries(filterSavedEntries(acronymsData, savedIds)).length,
    [savedIds],
  );

  return (
    <div className="animate-fade-in w-full max-w-3xl mx-auto py-4 space-y-8">
      <div className="text-center space-y-3">
        <span className="inline-flex rounded-full bg-[#2a4d69]/10 px-3 py-1 text-[11px] font-bold text-[#2a4d69] dark:bg-[#81b29a]/15 dark:text-[#bfe0cf] font-mono uppercase tracking-widest">
          Games
        </span>
        <h1 className="text-3xl sm:text-4xl font-black font-display tracking-tight text-slate-900 dark:text-slate-100 text-balance">
          Play &amp; Learn
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg mx-auto text-balance">
          Test how well you know Jamaican acronyms. Pick a game to get started.
        </p>
      </div>

      <div className="space-y-5">
        {/* Featured full-width Daily Puzzle card */}
        <Link
          href={DAILY_GAME.href}
          id={DAILY_GAME.id}
          className="group flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 rounded-2xl bg-gradient-to-br from-[#2a4d69] to-[#1a354c] p-6 sm:p-7 text-left text-white shadow-[var(--shadow-card-hover)] inset-ring-1 inset-ring-white/10 dark:inset-ring-white/15 transition-[transform,translate,scale,box-shadow] duration-200 ease-[var(--ease-ui)] pointer-fine:hover:-translate-y-0.5 active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69] dark:focus-visible:ring-[#8ab8dc] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0e151d]"
        >
          <div className="flex flex-col sm:flex-row sm:items-start gap-4 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#81b29a] ring-1 ring-white/15">
              <DailyIcon className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-bold tracking-tight text-white">
                  {DAILY_GAME.title}
                </h2>
                <span className="rounded-md bg-[#81b29a]/20 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#d4eee0] ring-1 ring-[#81b29a]/35 font-mono">
                  {DAILY_GAME.tagline}
                </span>
                <DailyStatusBadge variant="dark" />
              </div>
              <p className="text-sm text-[#d3e2ec] leading-relaxed max-w-xl text-pretty">
                {DAILY_GAME.description}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 self-start sm:self-center rounded-lg bg-white pl-4.5 pr-3.5 py-2.5 min-h-[44px] text-xs font-bold text-[#1a354c] shadow-xs transition-[background-color,transform] duration-150 ease-[var(--ease-ui)] hover:bg-[#f2f6f4] group-hover:bg-[#f2f6f4] dark:hover:bg-slate-100 dark:group-hover:bg-slate-100">
            Play
            <ChevronRight
              className="h-3.5 w-3.5 transition-[transform,translate] duration-150 ease-[var(--ease-ui)] group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </Link>

        {/* Balanced 2-column grid for Quiz and Guess */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {PRACTICE_GAMES.map((game) => {
            const Icon = game.icon;
            return (
              <Link
                key={game.href}
                href={game.href}
                id={game.id}
                className="surface-card surface-card-interactive group flex flex-col items-start gap-3.5 rounded-2xl p-6 text-left active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#8ab8dc]/60"
              >
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${game.iconTint}`}
                >
                  <Icon className="h-5.5 w-5.5" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                      {game.title}
                    </h2>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300 font-mono">
                      {game.tagline}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed text-pretty">
                    {game.description}
                  </p>
                </div>
                <span className="mt-auto pt-2 inline-flex items-center gap-0.5 text-xs font-bold text-[#2a4d69] transition-colors duration-150 group-hover:text-[#1d354b] dark:text-[#8ab8dc] dark:group-hover:text-[#b2d3ec]">
                  Play
                  <ChevronRight
                    className="h-3.5 w-3.5 transition-[transform,translate] duration-150 ease-[var(--ease-ui)] group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            );
          })}
        </div>

        {/* Quick-launch saved practice strip when the visitor has bookmarked acronyms */}
        {savedCount > 0 && (
          <section
            aria-label="Practice saved acronyms"
            id="games-saved-card"
            className="surface-card rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2a4d69]/10 text-[#2a4d69] dark:bg-[#81b29a]/15 dark:text-[#81b29a]">
                <Bookmark className="h-5 w-5 fill-current" aria-hidden="true" />
              </div>
              <div className="space-y-1 min-w-0">
                <h2 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Practice your {savedCount} saved{" "}
                  {savedCount === 1 ? "acronym" : "acronyms"}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed text-pretty">
                  Run a focused round built from your bookmarked list.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
              <Link
                href="/games/quiz?saved=1"
                id="games-saved-quiz-link"
                className="group inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#2a4d69] pl-4 pr-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#1d354b] dark:bg-[#2a4d69] dark:hover:bg-[#355f80] transition-[background-color,transform,scale,box-shadow] duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#8ab8dc]/60"
              >
                Quiz saved
                <ChevronRight
                  className="h-3.5 w-3.5 transition-[transform,translate] duration-150 ease-[var(--ease-ui)] group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/games/guess?saved=1"
                id="games-saved-guess-link"
                className="group inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#e0e0e0] bg-white pl-4 pr-3.5 py-2.5 text-xs font-bold text-slate-700 hover:border-[#adc2d2] hover:bg-slate-50 dark:border-white/12 dark:bg-[#0b1118] dark:text-slate-200 dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] transition-[background-color,border-color,color,transform,scale,box-shadow] duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
              >
                Guess saved
                <ChevronRight
                  className="h-3.5 w-3.5 transition-[transform,translate] duration-150 ease-[var(--ease-ui)] group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
