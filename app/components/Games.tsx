import Link from "next/link";
import { Brain, Puzzle, Target, ChevronRight, type LucideIcon } from "lucide-react";
import { DailyStatusBadge } from "./DailyBanner";

interface GameMeta {
  href: string;
  id: string;
  title: string;
  tagline: string;
  description: string;
  icon: LucideIcon;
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

const PRACTICE_GAMES: GameMeta[] = [
  {
    href: "/games/quiz",
    id: "game-card-quiz",
    title: "Quiz",
    tagline: "Multiple choice",
    description:
      "We show you a Jamaican acronym — pick what it stands for from four options. Ten questions a round.",
    icon: Brain,
  },
  {
    href: "/games/guess",
    id: "game-card-guess",
    title: "Guess",
    tagline: "Fill in the blanks",
    description:
      "We hide a letter or two of an acronym — read the clue and fill in what's missing, with the full name if you get stuck.",
    icon: Puzzle,
  },
];

export default function Games() {
  const DailyIcon = DAILY_GAME.icon;

  return (
    <div className="animate-fade-in w-full max-w-3xl mx-auto py-4 space-y-8">
      <div className="text-center space-y-3">
        <span className="inline-flex rounded-full bg-[#2a4d69]/10 px-3 py-1 text-[11px] font-bold text-[#2a4d69] font-mono uppercase tracking-widest">
          Games
        </span>
        <h1 className="text-3xl sm:text-4xl font-black font-display tracking-tight text-slate-900 text-balance">
          Play &amp; Learn
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto text-pretty">
          Test how well you know Jamaican acronyms. Pick a game to get started.
        </p>
      </div>

      <div className="space-y-5">
        {/* Featured full-width Daily Puzzle card */}
        <Link
          href={DAILY_GAME.href}
          id={DAILY_GAME.id}
          className="group flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-xl border border-[#adc2d2]/80 bg-gradient-to-br from-white to-[#f4f7fa] p-6 text-left shadow-xs transition hover:border-[#2a4d69]/40 hover:shadow-sm active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40"
        >
          <div className="flex flex-col sm:flex-row sm:items-start gap-4 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#2a4d69]/10 text-[#2a4d69]">
              <DailyIcon className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">{DAILY_GAME.title}</h2>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600 font-mono">
                  {DAILY_GAME.tagline}
                </span>
                <DailyStatusBadge />
              </div>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl text-pretty">
                {DAILY_GAME.description}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 self-start sm:self-center rounded-lg bg-[#2a4d69] px-4 py-2.5 min-h-[44px] text-xs font-bold text-white transition group-hover:bg-[#1d354b]">
            Play
            <ChevronRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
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
                className="group flex flex-col items-start gap-3 rounded-xl border border-[#e0e0e0] bg-white p-6 text-left transition hover:border-[#adc2d2] hover:shadow-xs active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#2a4d69]/10 text-[#2a4d69]">
                  <Icon className="h-5.5 w-5.5" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">{game.title}</h2>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600 font-mono">
                      {game.tagline}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed text-pretty">
                    {game.description}
                  </p>
                </div>
                <span className="mt-auto pt-2 inline-flex items-center gap-0.5 text-xs font-bold text-[#2a4d69] group-hover:translate-x-0.5 transition-transform">
                  Play
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
