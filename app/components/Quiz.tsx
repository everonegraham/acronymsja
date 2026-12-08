"use client";

import { useState, useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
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
  buildQuizRound,
  buildQuizRoundFromEntries,
  countDistinctPlayableEntries,
  filterPlayableEntries,
  scoreBlurb,
  type QuizOption,
  type QuizQuestion,
} from "../lib/games";
import {
  filterSavedEntries,
  getSavedIdsServerSnapshot,
  getSavedIdsSnapshot,
  subscribeSaved,
} from "../lib/saved";
import RoundComplete, { type MissedEntry } from "./RoundComplete";
import { Bookmark, Brain, Check, X, ChevronRight } from "lucide-react";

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

export default function Quiz() {
  const [category, setCategory] = useState<GameCategory>("all");
  const [status, setStatus] = useState<Status>("idle");
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [current, setCurrent] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<MissedEntry[]>([]);
  const [bestScore, setBestScore] = useState<number | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const promptRef = useRef<HTMLDivElement | null>(null);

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

  // Read ?saved=1 safely after hydration so /games/quiz remains statically prerendered.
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
  const bestKey = `acronyms-quiz-best-${category}`;
  const savedBest = useSyncExternalStore(
    subscribeStorage,
    () => (category === "saved" ? null : readPersonalBest(bestKey)),
    () => null,
  );

  // Questions are generated here (in an event handler, never during render) so
  // the random picks can't cause an SSR/client hydration mismatch.
  const startRound = useCallback(() => {
    const nextQuestions =
      category === "saved"
        ? buildQuizRoundFromEntries(savedEntries, factualAcronyms, ROUND_LENGTH)
        : buildQuizRound(getPoolForCategory(category), ROUND_LENGTH, factualAcronyms);
    if (nextQuestions.length === 0) {
      setStatus("idle");
      return;
    }
    setQuestions(nextQuestions);
    setCurrent(0);
    setSelectedKey(null);
    setScore(0);
    setMissed([]);
    setBestScore(null);
    setIsNewBest(false);
    setStatus("playing");
    setLiveAnnouncement(
      `Quiz started. Question 1 of ${nextQuestions.length}: what does ${nextQuestions[0].acronym} stand for?`,
    );
  }, [category, savedEntries]);

  const question = questions[current];
  const answered = selectedKey !== null;

  const handleAnswer = useCallback(
    (option: QuizOption) => {
      if (answered || !question) return; // lock the answer once chosen
      setSelectedKey(option.key);
      const nextScore = option.correct ? score + 1 : score;
      if (option.correct) {
        setScore(nextScore);
        setLiveAnnouncement(
          `Correct! ${question.acronym} stands for ${question.fullName}. Score: ${nextScore} of ${questions.length}.`,
        );
      } else {
        setMissed((prev) => [
          ...prev,
          {
            id: question.id,
            acronym: question.acronym,
            fullName: question.fullName,
          },
        ]);
        setLiveAnnouncement(
          `Incorrect. ${question.acronym} stands for ${question.fullName}. Score: ${nextScore} of ${questions.length}.`,
        );
      }
    },
    [answered, question, score, questions.length],
  );

  const handleNext = useCallback(() => {
    if (current + 1 >= questions.length) {
      let nextBest: number | null = null;
      let beaten = false;
      if (category !== "saved") {
        const key = `acronyms-quiz-best-${category}`;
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
            : ` Personal best: ${nextBest} out of ${questions.length}.`;
      setLiveAnnouncement(
        `Round complete! You scored ${score} out of ${questions.length}. ${scoreBlurb(score, questions.length)}${bestNote}`,
      );
      return;
    }
    const nextIdx = current + 1;
    const nextQuestion = questions[nextIdx];
    setCurrent(nextIdx);
    setSelectedKey(null);
    if (nextQuestion) {
      setLiveAnnouncement(
        `Question ${nextIdx + 1} of ${questions.length}: what does ${nextQuestion.acronym} stand for?`,
      );
    }
  }, [current, questions, category, score]);

  // Keep keyboard focus smooth across question transitions: move to Next/See
  // Results once the option buttons disable, and to the prompt card on each new
  // question so Tab reaches Option 1 and 1–4 shortcuts work without accidental Enter.
  useEffect(() => {
    if (status !== "playing" || !question) return;
    if (answered) {
      nextBtnRef.current?.focus({ preventScroll: true });
    } else {
      promptRef.current?.focus({ preventScroll: true });
    }
  }, [status, current, answered, question]);

  // Keyboard shortcuts during play: 1-4 pick options while unanswered, and
  // Enter advances to the next question once answered.
  useEffect(() => {
    if (status !== "playing" || !question) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLElement | null;

      if (!answered) {
        if (target?.closest("input, textarea, select")) return;
        const idx = Number(e.key) - 1;
        if (e.key >= "1" && e.key <= "4" && idx >= 0 && idx < question.options.length) {
          e.preventDefault();
          handleAnswer(question.options[idx]);
        }
        return;
      }

      if (e.key === "Enter" && !e.shiftKey) {
        if (
          target?.closest(
            "a, button:not(:disabled), input:not(:disabled), textarea, select",
          )
        ) {
          return;
        }
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [status, question, answered, handleAnswer, handleNext]);

  return (
    <>
      {/* Persistent polite live region mounted across idle, playing, and finished
          states so screen readers announce answer results and round completion. */}
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </p>

      {status === "idle" ? (
        <div className="animate-fade-in w-full max-w-xl mx-auto py-8 text-center space-y-6">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2a4d69]/10 text-[#2a4d69] dark:bg-[#2a4d69]/40 dark:text-[#8ab8dc]">
            <Brain className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-black font-display tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              Test Your Knowledge
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto text-pretty">
              We&apos;ll show you a Jamaican acronym — you pick what it stands for.
              Filter by category or test yourself across the full directory.
            </p>
          </div>

          {/* Category selector */}
          <div className="space-y-2.5">
            <div
              role="group"
              aria-label="Filter quiz by category"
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
                id="quiz-category-saved"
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
              id="quiz-saved-empty"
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
                    : "Tap the bookmark icon on any acronym in the directory to build a custom quiz round — even 1 to 3 saved acronyms is enough."}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                <Link
                  href="/"
                  id="quiz-saved-browse-link"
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
                  Quiz all acronyms
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={startRound}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#2a4d69] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#1d354b] dark:bg-[#2a4d69] dark:hover:bg-[#355f80] transition-[background-color,transform,scale,box-shadow] duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#8ab8dc]/60"
              id="quiz-start-btn"
            >
              Start Quiz
            </button>
          )}
        </div>
      ) : status === "finished" ? (
        <RoundComplete
          score={score}
          total={questions.length}
          onRestart={startRound}
          restartId="quiz-restart-btn"
          missed={missed}
          bestScore={bestScore}
          isNewBest={isNewBest}
        />
      ) : question ? (
        <div className="animate-fade-in w-full max-w-xl mx-auto py-4 space-y-6">
          <h1 className="sr-only">Test Your Knowledge</h1>

          {/* Progress + running score */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="font-mono text-slate-600 dark:text-slate-400 uppercase tracking-widest tabular-nums">
                Question {current + 1} / {questions.length}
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
              aria-valuemax={questions.length}
              aria-label="Quiz progress"
            >
              <div
                className="h-full rounded-full bg-[#2a4d69] dark:bg-[#81b29a] transition-[width] duration-300 ease-[var(--ease-ui)]"
                style={{
                  width: `${((current + (answered ? 1 : 0)) / questions.length) * 100}%`,
                }}
              />
            </div>
          </div>

          {/* Prompt */}
          <div
            ref={promptRef}
            tabIndex={-1}
            className="surface-card rounded-2xl p-6 text-center focus:outline-none"
          >
            <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider font-mono">
              What does this stand for?
            </p>
            <p className="mt-2 text-4xl font-black font-display tracking-tight text-slate-900 dark:text-slate-100">
              {question.acronym}
            </p>
          </div>

          {/* Options */}
          <div className="flex flex-col gap-3" id="quiz-options">
            {question.options.map((option, index) => {
              const isPicked = option.key === selectedKey;

              // Default until answered; then the right answer always turns green and
              // a wrong pick turns red. Untouched options dim slightly.
              let state =
                "surface-card border-transparent hover:border-[#adc2d2] hover:shadow-[var(--shadow-card-hover)] dark:text-slate-100 dark:hover:border-[#81b29a]/50";
              let keycapState =
                "border-[#e0e0e0] bg-slate-50 text-slate-600 group-hover:border-[#adc2d2] group-hover:text-[#2a4d69] dark:border-white/15 dark:bg-[#0b1118] dark:text-slate-400 dark:group-hover:border-[#81b29a]/50 dark:group-hover:text-[#81b29a]";

              if (answered) {
                if (option.correct) {
                  state =
                    "border-emerald-400 bg-emerald-50 text-emerald-900 shadow-xs dark:border-emerald-400/60 dark:bg-emerald-950/60 dark:text-emerald-100";
                  keycapState =
                    "border-emerald-300 bg-emerald-100/80 text-emerald-800 dark:border-emerald-400/40 dark:bg-emerald-900/60 dark:text-emerald-200";
                } else if (isPicked) {
                  state =
                    "border-red-300 bg-red-50 text-red-900 shadow-xs dark:border-red-400/60 dark:bg-red-950/60 dark:text-red-100";
                  keycapState =
                    "border-red-300 bg-red-100/80 text-red-800 dark:border-red-400/40 dark:bg-red-900/60 dark:text-red-200";
                } else {
                  state =
                    "surface-card border-transparent opacity-60 dark:text-slate-300 dark:opacity-50";
                  keycapState =
                    "border-[#e0e0e0] bg-slate-50 text-slate-500 dark:border-white/15 dark:bg-[#0b1118] dark:text-slate-400";
                }
              }

              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => handleAnswer(option)}
                  disabled={answered}
                  className={`group flex min-h-[44px] items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left text-sm font-medium text-slate-700 transition-[background-color,border-color,box-shadow,transform,scale] duration-150 ease-[var(--ease-ui)] enabled:active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#8ab8dc]/60 disabled:cursor-default ${state}`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`hidden sm:inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border font-mono text-[11px] font-bold tabular-nums transition-[background-color,border-color,color] duration-150 ${keycapState}`}
                    >
                      {index + 1}
                    </span>
                    <span className="text-pretty">{option.label}</span>
                  </span>
                  {answered && option.correct && (
                    <Check
                      className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300"
                      aria-hidden="true"
                    />
                  )}
                  {answered && isPicked && !option.correct && (
                    <X
                      className="h-4 w-4 shrink-0 text-red-700 dark:text-red-300"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Reveal + advance */}
          {answered && (
            <div className="animate-fade-in space-y-4">
              <div className="surface-card rounded-2xl p-5">
                <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider font-mono">
                  {question.acronym} — {question.fullName}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-4 text-pretty">
                  {question.description}
                </p>
              </div>
              <div className="flex justify-end">
                <button
                  ref={nextBtnRef}
                  type="button"
                  onClick={handleNext}
                  className="group inline-flex w-full sm:w-auto min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#2a4d69] pl-5 pr-4 py-2.5 text-xs font-bold text-white hover:bg-[#1d354b] dark:bg-[#2a4d69] dark:hover:bg-[#355f80] transition-[background-color,transform,scale,box-shadow] duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#8ab8dc]/60"
                  id="quiz-next-btn"
                >
                  {current + 1 >= questions.length ? "See Results" : "Next"}
                  <ChevronRight
                    className="h-3.5 w-3.5 transition-[transform,translate] duration-150 ease-[var(--ease-ui)] group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </>
  );
}
