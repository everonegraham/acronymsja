"use client";

import { useState, useCallback, useRef, useEffect, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  acronymsData,
  factualAcronyms,
  CATEGORY_META,
  CATEGORY_ORDER,
  type Category,
} from "../lib/acronyms";
import {
  DEFAULT_ROUND_LENGTH,
  buildGuessRound,
  buildGuessRoundFromEntries,
  countDistinctPlayableEntries,
  filterPlayableEntries,
  scoreBlurb,
  type GuessRound,
} from "../lib/games";
import {
  filterSavedEntries,
  getSavedIdsServerSnapshot,
  getSavedIdsSnapshot,
  subscribeSaved,
} from "../lib/saved";
import RoundComplete, { type MissedEntry } from "./RoundComplete";
import { Bookmark, Puzzle, Check, X, ChevronRight, Lightbulb, SkipForward } from "lucide-react";

const ROUND_LENGTH = DEFAULT_ROUND_LENGTH;

type Status = "idle" | "playing" | "finished";
type GameCategory = "all" | "saved" | Exclude<Category, "other">;

const GAME_CATEGORIES = CATEGORY_ORDER.filter(
  (c): c is Exclude<Category, "other"> => c !== "other",
);

function getPoolForCategory(category: Exclude<GameCategory, "saved">) {
  return category === "all"
    ? factualAcronyms
    : factualAcronyms.filter((a) => a.category === category);
}

function getCategoryLabel(category: GameCategory): string {
  if (category === "all") return "";
  if (category === "saved") return "Saved";
  return CATEGORY_META[category].label;
}

function hasSavedQueryParam(): boolean {
  const params = new URLSearchParams(window.location.search);
  const val = params.get("saved");
  return val === "1" || val === "true";
}

function readPersonalBest(key: string): number | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writePersonalBest(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* storage may be unavailable (private mode) */
  }
}

function subscribeStorage(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

export default function Guess() {
  const [category, setCategory] = useState<GameCategory>("all");
  const [status, setStatus] = useState<Status>("idle");
  const [rounds, setRounds] = useState<GuessRound[]>([]);
  const [current, setCurrent] = useState(0);
  const [inputs, setInputs] = useState<Record<number, string>>({});
  const [answered, setAnswered] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [showFullName, setShowFullName] = useState(false);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<MissedEntry[]>([]);
  const [bestScore, setBestScore] = useState<number | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const inputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);

  const savedIds = useSyncExternalStore(
    subscribeSaved,
    getSavedIdsSnapshot,
    getSavedIdsServerSnapshot,
  );
  const allSavedEntries = useMemo(
    () => filterSavedEntries(acronymsData, savedIds),
    [savedIds],
  );
  const savedEntries = useMemo(
    () => filterPlayableEntries(allSavedEntries),
    [allSavedEntries],
  );
  const hasOnlySatireSaved = allSavedEntries.length > 0 && savedEntries.length === 0;

  // Read ?saved=1 safely after hydration so /games/guess remains statically prerendered.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (hasSavedQueryParam()) {
      setCategory("saved");
    }
    /* eslint-enable react-hooks/set-state-in-effect */

    const onPopState = () => {
      setCategory(hasSavedQueryParam() ? "saved" : "all");
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const selectCategory = useCallback((next: GameCategory) => {
    setCategory(next);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (next === "saved") {
      url.searchParams.set("saved", "1");
    } else {
      url.searchParams.delete("saved");
    }
    const nextHref = `${url.pathname}${url.search}${url.hash}`;
    const currentHref = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextHref !== currentHref) {
      window.history.replaceState(window.history.state, "", nextHref);
    }
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<Exclude<GameCategory, "saved">, number> = {
      all: factualAcronyms.length,
      government: 0,
      public: 0,
      private: 0,
      civic: 0,
    };
    for (const a of factualAcronyms) {
      if (a.category !== "other") counts[a.category] += 1;
    }
    return counts;
  }, []);

  const activePool = useMemo(
    () => (category === "saved" ? savedEntries : getPoolForCategory(category)),
    [category, savedEntries],
  );
  const roundSize = Math.min(ROUND_LENGTH, countDistinctPlayableEntries(activePool));
  const categoryLabel = getCategoryLabel(category);
  const isSavedEmpty = category === "saved" && roundSize === 0;
  const bestKey = `acronyms-guess-best-${category}`;
  const savedBest = useSyncExternalStore(
    subscribeStorage,
    () => (category === "saved" ? null : readPersonalBest(bestKey)),
    () => null,
  );

  // Built in an event handler (never during render) so the random picks can't
  // cause an SSR/client hydration mismatch.
  const startRound = useCallback(() => {
    const nextRounds =
      category === "saved"
        ? buildGuessRoundFromEntries(savedEntries, ROUND_LENGTH, factualAcronyms)
        : buildGuessRound(getPoolForCategory(category), ROUND_LENGTH, factualAcronyms);
    if (nextRounds.length === 0) {
      setStatus("idle");
      return;
    }
    setRounds(nextRounds);
    setCurrent(0);
    setInputs({});
    setAnswered(false);
    setSkipped(false);
    setShowFullName(false);
    setScore(0);
    setMissed([]);
    setBestScore(null);
    setIsNewBest(false);
    setStatus("playing");
    setLiveAnnouncement(`Game started. Question 1 of ${nextRounds.length}.`);
  }, [category, savedEntries]);

  const round = rounds[current];

  // Move focus to the first blank on each new question, and to Next/See Results
  // once the blanks become disabled after checking or skipping.
  useEffect(() => {
    if (status !== "playing" || !round) return;
    if (answered) {
      nextBtnRef.current?.focus({ preventScroll: true });
    } else {
      inputRefs.current[round.blanks[0]]?.focus();
    }
  }, [current, status, round, answered]);

  const allFilled = round
    ? round.blanks.every((p) => (inputs[p] ?? "").trim().length > 0)
    : false;
  const isCorrect =
    !skipped &&
    (round
      ? round.blanks.every(
          (p) =>
            (inputs[p] ?? "").trim().toUpperCase() === round.entry.acronym[p].toUpperCase(),
        )
      : false);

  const handleShowFullName = () => {
    if (answered || !round || showFullName) return;
    setShowFullName(true);
    setLiveAnnouncement(`Hint revealed: full name is ${round.entry.fullName}.`);
    const nextBlank =
      round.blanks.find((p) => !(inputs[p] ?? "").trim()) ?? round.blanks[0];
    if (nextBlank !== undefined) {
      inputRefs.current[nextBlank]?.focus({ preventScroll: true });
    }
  };

  const handleCheck = () => {
    if (answered || !allFilled || !round) return;
    setAnswered(true);
    setSkipped(false);
    const nextScore = isCorrect ? score + 1 : score;
    if (isCorrect) {
      setScore(nextScore);
      setLiveAnnouncement(
        `Correct! ${round.entry.acronym} stands for ${round.entry.fullName}. Score: ${nextScore} of ${rounds.length}.`,
      );
    } else {
      setMissed((prev) => [
        ...prev,
        {
          id: round.entry.id,
          acronym: round.entry.acronym,
          fullName: round.entry.fullName,
        },
      ]);
      setLiveAnnouncement(
        `Incorrect. The answer is ${round.entry.acronym}, ${round.entry.fullName}. Score: ${nextScore} of ${rounds.length}.`,
      );
    }
  };

  const handleSkip = () => {
    if (answered || !round) return;
    setSkipped(true);
    setAnswered(true);
    setMissed((prev) => [
      ...prev,
      {
        id: round.entry.id,
        acronym: round.entry.acronym,
        fullName: round.entry.fullName,
      },
    ]);
    setLiveAnnouncement(
      `Skipped. The answer is ${round.entry.acronym}, ${round.entry.fullName}. Score: ${score} of ${rounds.length}.`,
    );
  };

  const handleNext = useCallback(() => {
    if (current + 1 >= rounds.length) {
      let nextBest: number | null = null;
      let beaten = false;
      if (category !== "saved") {
        const key = `acronyms-guess-best-${category}`;
        const prevBest = readPersonalBest(key);
        beaten = prevBest === null ? score > 0 : score > prevBest;
        nextBest = prevBest === null ? score : Math.max(prevBest, score);
        writePersonalBest(key, nextBest);
      }
      setBestScore(nextBest);
      setIsNewBest(beaten);
      setStatus("finished");
      const bestNote =
        nextBest === null
          ? ""
          : beaten
            ? " New personal best!"
            : ` Personal best: ${nextBest} out of ${rounds.length}.`;
      setLiveAnnouncement(
        `Round complete! You scored ${score} out of ${rounds.length}. ${scoreBlurb(score, rounds.length)}${bestNote}`,
      );
      return;
    }
    const nextIdx = current + 1;
    setCurrent(nextIdx);
    setInputs({});
    setAnswered(false);
    setSkipped(false);
    setShowFullName(false);
    setLiveAnnouncement(`Question ${nextIdx + 1} of ${rounds.length}.`);
  }, [current, rounds.length, category, score]);

  // Once a question is answered, pressing Enter anywhere advances to the next one.
  useEffect(() => {
    if (status !== "playing" || !answered) return;
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (
        e.key !== "Enter" ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.shiftKey ||
        e.repeat
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          "a, button:not(:disabled), input:not(:disabled), textarea, select",
        )
      ) {
        return;
      }
      e.preventDefault();
      handleNext();
    };
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, [status, answered, handleNext]);

  const setLetter = (pos: number, value: string) => {
    if (answered || !round) return;
    const cleaned = value.replace(/[^A-Za-z]/g, "").toUpperCase();
    const prev = (inputs[pos] ?? "").toUpperCase();
    let ch = "";
    if (cleaned.length === 1) {
      ch = cleaned;
    } else if (cleaned.length > 1) {
      ch =
        prev && cleaned.endsWith(prev) && !cleaned.startsWith(prev)
          ? cleaned[0]
          : cleaned.slice(-1);
    }
    setInputs((currentInputs) => ({ ...currentInputs, [pos]: ch }));
    const typedValidChar = ch !== "" && !(ch === prev && /[^A-Za-z]/.test(value));
    if (typedValidChar) {
      const order = round.blanks;
      const next = order[order.indexOf(pos) + 1];
      if (next !== undefined) inputRefs.current[next]?.focus();
    }
  };

  const onKeyDown = (pos: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!round) return;
    const order = round.blanks;
    const idx = order.indexOf(pos);
    if (e.key === "Enter" && allFilled) {
      e.preventDefault();
      handleCheck();
    } else if (e.key === "Backspace" && !(inputs[pos] ?? "")) {
      const prev = order[idx - 1];
      if (prev !== undefined) inputRefs.current[prev]?.focus();
    } else if (e.key === "ArrowLeft") {
      const prev = order[idx - 1];
      if (prev !== undefined) {
        e.preventDefault();
        inputRefs.current[prev]?.focus();
      }
    } else if (e.key === "ArrowRight") {
      const next = order[idx + 1];
      if (next !== undefined) {
        e.preventDefault();
        inputRefs.current[next]?.focus();
      }
    }
  };

  return (
    <>
      {/* Persistent polite live region mounted across idle, playing, and finished
          states so screen readers announce hints, guesses, skips, and round completion. */}
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </p>

      {status === "idle" ? (
        <div className="animate-fade-in w-full max-w-xl mx-auto py-8 text-center space-y-6">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#eef5f1] text-[#245a44] ring-1 ring-[#81b29a]/35 dark:bg-emerald-950/60 dark:text-[#81b29a] dark:ring-[#81b29a]/30">
            <Puzzle className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-black font-display tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              Fill in the Blanks
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto text-pretty">
              Each acronym is missing a letter or two. Read the clue and fill in
              what&apos;s missing — with the full name available if you get stuck.
            </p>
          </div>

          {/* Category selector */}
          <div className="space-y-2.5">
            <div
              role="group"
              aria-label="Filter game by category"
              className="flex flex-wrap items-center justify-center gap-2"
            >
              <button
                type="button"
                onClick={() => selectCategory("all")}
                aria-pressed={category === "all"}
                className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition-[background-color,color,box-shadow,transform,scale] duration-150 active:scale-[0.96] ring-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
                  category === "all"
                    ? "bg-[#2a4d69] text-white ring-[#2a4d69] dark:bg-[#81b29a] dark:text-[#0e151d] dark:ring-[#81b29a]"
                    : "bg-white text-slate-600 ring-slate-200 hover:ring-[#adc2d2] hover:text-slate-800 dark:bg-[#15202b] dark:text-slate-300 dark:ring-white/12 dark:hover:ring-[#81b29a]/40 dark:hover:text-slate-100"
                }`}
              >
                All
                <span className="text-[11px] font-mono tabular-nums opacity-80">
                  {categoryCounts.all}
                </span>
              </button>
              <button
                type="button"
                id="guess-category-saved"
                onClick={() => selectCategory("saved")}
                aria-pressed={category === "saved"}
                className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition-[background-color,color,box-shadow,transform,scale] duration-150 active:scale-[0.96] ring-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
                  category === "saved"
                    ? "bg-[#2a4d69] text-white ring-[#2a4d69] dark:bg-[#81b29a] dark:text-[#0e151d] dark:ring-[#81b29a]"
                    : "bg-white text-slate-600 ring-slate-200 hover:ring-[#adc2d2] hover:text-slate-800 dark:bg-[#15202b] dark:text-slate-300 dark:ring-white/12 dark:hover:ring-[#81b29a]/40 dark:hover:text-slate-100"
                }`}
              >
                <Bookmark
                  className={`h-3.5 w-3.5 ${category === "saved" ? "fill-current" : ""}`}
                  aria-hidden="true"
                />
                Saved
                <span className="text-[11px] font-mono tabular-nums opacity-80">
                  {savedEntries.length}
                </span>
              </button>
              {GAME_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    type="button"
                    key={cat}
                    onClick={() => selectCategory(cat)}
                    aria-pressed={active}
                    className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition-[background-color,color,box-shadow,transform,scale] duration-150 active:scale-[0.96] ring-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50 ${
                      active
                        ? CATEGORY_META[cat].badge
                        : "bg-white text-slate-600 ring-slate-200 hover:ring-[#adc2d2] hover:text-slate-800 dark:bg-[#15202b] dark:text-slate-300 dark:ring-white/12 dark:hover:ring-[#81b29a]/40 dark:hover:text-slate-100"
                    }`}
                  >
                    {CATEGORY_META[cat].label}
                    <span className="text-[11px] font-mono tabular-nums opacity-80">
                      {categoryCounts[cat]}
                    </span>
                  </button>
                );
              })}
            </div>
            {!isSavedEmpty && (
              <p className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                {roundSize} {roundSize === 1 ? "question" : "questions"}
                {categoryLabel ? ` · ${categoryLabel}` : ""}
                {savedBest != null ? ` · Best ${savedBest}/${roundSize}` : ""}
              </p>
            )}
          </div>

          {isSavedEmpty ? (
            <div
              id="guess-saved-empty"
              className="surface-card rounded-2xl p-6 max-w-md mx-auto text-center space-y-4"
            >
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#2a4d69]/10 text-[#2a4d69] dark:bg-[#81b29a]/15 dark:text-[#81b29a]">
                <Bookmark className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  {hasOnlySatireSaved
                    ? "No playable saved acronyms"
                    : "No saved acronyms yet"}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed text-pretty">
                  {hasOnlySatireSaved
                    ? "Your saved list only has satirical entries, which aren't included in games. Bookmark real Jamaican acronyms in the directory to practice them here."
                    : "Tap the bookmark icon on any acronym in the directory to build a custom practice round — even 1 to 3 saved acronyms is enough."}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                <Link
                  href="/"
                  id="guess-saved-browse-link"
                  className="group inline-flex w-full sm:w-auto min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#2a4d69] pl-5 pr-4 py-2.5 text-xs font-bold text-white hover:bg-[#1d354b] dark:bg-[#2a4d69] dark:hover:bg-[#355f80] transition-[background-color,transform,scale,box-shadow] duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#8ab8dc]/60"
                >
                  Browse directory
                  <ChevronRight
                    className="h-3.5 w-3.5 transition-[transform,translate] duration-150 ease-[var(--ease-ui)] group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
                <button
                  type="button"
                  onClick={() => selectCategory("all")}
                  className="inline-flex w-full sm:w-auto min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#e0e0e0] bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:border-[#adc2d2] hover:bg-slate-50 dark:border-white/12 dark:bg-[#0b1118] dark:text-slate-200 dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] transition-[background-color,border-color,color,transform,scale,box-shadow] duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                >
                  Play all acronyms
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={startRound}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#2a4d69] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#1d354b] dark:bg-[#2a4d69] dark:hover:bg-[#355f80] transition-[background-color,transform,scale,box-shadow] duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#8ab8dc]/60"
              id="guess-start-btn"
            >
              Start Game
            </button>
          )}
        </div>
      ) : status === "finished" ? (
        <RoundComplete
          score={score}
          total={rounds.length}
          onRestart={startRound}
          restartId="guess-restart-btn"
          missed={missed}
          bestScore={bestScore}
          isNewBest={isNewBest}
        />
      ) : round ? (
        <div className="animate-fade-in w-full max-w-xl mx-auto py-4 space-y-6">
          <h1 className="sr-only">Fill in the Blanks</h1>

          {/* Progress + running score */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="font-mono text-slate-600 dark:text-slate-400 uppercase tracking-widest tabular-nums">
                Question {current + 1} / {rounds.length}
                {categoryLabel ? ` · ${categoryLabel}` : ""}
              </span>
              <span className="text-slate-600 dark:text-slate-400 tabular-nums">
                Score: <strong className="text-[#2a4d69] dark:text-[#81b29a]">{score}</strong>
              </span>
            </div>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
              role="progressbar"
              aria-valuenow={current + (answered ? 1 : 0)}
              aria-valuemin={0}
              aria-valuemax={rounds.length}
              aria-label="Round progress"
            >
              <div
                className="h-full rounded-full bg-[#2a4d69] dark:bg-[#81b29a] transition-[width] duration-300 ease-[var(--ease-ui)]"
                style={{
                  width: `${((current + (answered ? 1 : 0)) / rounds.length) * 100}%`,
                }}
              />
            </div>
          </div>

          {/* Acronym with blanks */}
          <div className="surface-card rounded-2xl p-6 text-center">
            <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider font-mono">
              Fill in the missing letter{round.blanks.length > 1 ? "s" : ""}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 font-display">
              {[...round.entry.acronym].map((ch, i) => {
                if (round.blanks.includes(i)) {
                  const typed = inputs[i] ?? "";
                  const slotCorrect = !skipped && typed.toUpperCase() === ch.toUpperCase();
                  const ring = !answered
                    ? "border-[#adc2d2] focus:border-[#2a4d69] focus:ring-2 focus:ring-[#2a4d69]/20 dark:bg-[#0b1118] dark:border-slate-600 dark:text-slate-100 dark:focus:border-[#81b29a] dark:focus:ring-[#81b29a]/25"
                    : skipped
                      ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/50 dark:bg-amber-950/50 dark:text-amber-200"
                      : slotCorrect
                        ? "border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-400/60 dark:bg-emerald-950/60 dark:text-emerald-200"
                        : "border-red-300 bg-red-50 text-red-700 dark:border-red-400/60 dark:bg-red-950/60 dark:text-red-200";
                  return (
                    <input
                      key={`${current}-${i}`}
                      ref={(el) => {
                        inputRefs.current[i] = el;
                      }}
                      type="text"
                      inputMode="text"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      value={skipped ? ch : typed}
                      disabled={answered}
                      onChange={(e) => setLetter(i, e.target.value)}
                      onKeyDown={(e) => onKeyDown(i, e)}
                      aria-label={`Missing letter ${round.blanks.indexOf(i) + 1} of ${round.blanks.length}`}
                      className={`h-14 w-12 rounded-xl border-2 text-center text-3xl font-black uppercase text-slate-900 outline-none transition-[background-color,border-color,color,box-shadow] duration-150 ${ring}`}
                    />
                  );
                }
                if (ch === " ") return <span key={`${current}-${i}`} className="w-2" />;
                return (
                  <span
                    key={`${current}-${i}`}
                    className="text-4xl font-black tracking-tight text-slate-900 dark:text-slate-100"
                  >
                    {ch}
                  </span>
                );
              })}
            </div>
            {answered && (
              <div className="mt-4 flex flex-col items-center gap-1.5">
                {isCorrect ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    <Check className="h-4 w-4" aria-hidden="true" /> Correct
                  </span>
                ) : skipped ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-300">
                    <SkipForward className="h-4 w-4" aria-hidden="true" /> Skipped
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700 dark:text-red-300">
                    <X className="h-4 w-4" aria-hidden="true" /> Not quite
                  </span>
                )}
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200 text-balance">
                  {round.entry.acronym} — {round.entry.fullName}
                </p>
              </div>
            )}
          </div>

          {/* Clue shown upfront by default, with an optional full-name reveal */}
          <div className="surface-card rounded-2xl p-5 space-y-3">
            <div>
              <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider font-mono">
                Clue
              </p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300 text-pretty">
                {round.entry.description}
              </p>
            </div>
            {!answered &&
              (showFullName ? (
                <div>
                  <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider font-mono">
                    Full name
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-700 dark:text-slate-100 text-pretty">
                    {round.entry.fullName}
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleShowFullName}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-lg px-2 -mx-2 -my-1 text-xs font-bold text-[#2a4d69] hover:text-[#1d354b] dark:text-[#8ab8dc] dark:hover:text-[#b2d3ec] transition-[color,transform,scale] duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#8ab8dc]/60"
                  id="guess-fullname-btn"
                >
                  <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                  Still stuck? Show full name
                </button>
              ))}
          </div>

          {/* Skip / check / advance */}
          {answered ? (
            <div className="flex items-center justify-end">
              <button
                ref={nextBtnRef}
                type="button"
                onClick={handleNext}
                className="group inline-flex w-full sm:w-auto min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#2a4d69] pl-5 pr-4 py-2.5 text-xs font-bold text-white hover:bg-[#1d354b] dark:bg-[#2a4d69] dark:hover:bg-[#355f80] transition-[background-color,transform,scale,box-shadow] duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#8ab8dc]/60"
                id="guess-next-btn"
              >
                {current + 1 >= rounds.length ? "See Results" : "Next"}
                <ChevronRight
                  className="h-3.5 w-3.5 transition-[transform,translate] duration-150 ease-[var(--ease-ui)] group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between sm:justify-end gap-2.5">
              <button
                type="button"
                onClick={handleSkip}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#e0e0e0] bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:border-[#adc2d2] hover:bg-slate-50 dark:border-white/12 dark:bg-[#15202b] dark:text-slate-200 dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] transition-[background-color,border-color,color,transform,scale,box-shadow] duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                id="guess-skip-btn"
              >
                <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                Skip
              </button>
              <button
                type="button"
                onClick={handleCheck}
                disabled={!allFilled}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#2a4d69] px-6 py-2.5 text-xs font-bold text-white transition-[background-color,color,transform,scale,box-shadow] duration-150 enabled:active:scale-[0.96] enabled:hover:bg-[#1d354b] dark:bg-[#2a4d69] dark:enabled:hover:bg-[#355f80] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#8ab8dc]/60 disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 disabled:opacity-100 disabled:cursor-not-allowed"
                id="guess-check-btn"
              >
                Check
              </button>
            </div>
          )}
        </div>
      ) : null}
    </>
  );
}
