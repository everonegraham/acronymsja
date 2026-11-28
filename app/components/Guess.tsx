"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { factualAcronyms } from "../lib/acronyms";
import { buildGuessRound, type GuessRound } from "../lib/games";
import RoundComplete from "./RoundComplete";
import { Puzzle, Check, X, ChevronRight, Lightbulb } from "lucide-react";

const ROUND_LENGTH = 10;

type Status = "idle" | "playing" | "finished";

export default function Guess() {
  const [status, setStatus] = useState<Status>("idle");
  const [rounds, setRounds] = useState<GuessRound[]>([]);
  const [current, setCurrent] = useState(0);
  const [inputs, setInputs] = useState<Record<number, string>>({});
  const [answered, setAnswered] = useState(false);
  const [showFullName, setShowFullName] = useState(false);
  const [score, setScore] = useState(0);
  const inputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  // Built in an event handler (never during render) so the random picks can't
  // cause an SSR/client hydration mismatch.
  const startRound = useCallback(() => {
    setRounds(buildGuessRound(factualAcronyms, ROUND_LENGTH));
    setCurrent(0);
    setInputs({});
    setAnswered(false);
    setShowFullName(false);
    setScore(0);
    setStatus("playing");
  }, []);

  const round = rounds[current];

  // Move focus to the first blank as each question appears.
  useEffect(() => {
    if (status !== "playing" || !round) return;
    inputRefs.current[round.blanks[0]]?.focus();
  }, [current, status, round]);

  const allFilled = round
    ? round.blanks.every((p) => (inputs[p] ?? "").trim().length > 0)
    : false;
  const isCorrect = round
    ? round.blanks.every(
        (p) =>
          (inputs[p] ?? "").trim().toUpperCase() === round.entry.acronym[p].toUpperCase(),
      )
    : false;

  const handleCheck = () => {
    if (answered || !allFilled) return;
    setAnswered(true);
    if (isCorrect) setScore((s) => s + 1);
  };

  const handleNext = useCallback(() => {
    if (current + 1 >= rounds.length) {
      setStatus("finished");
      return;
    }
    setCurrent((c) => c + 1);
    setInputs({});
    setAnswered(false);
    setShowFullName(false);
  }, [current, rounds.length]);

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

  // ---- Intro / idle screen ------------------------------------------------
  if (status === "idle") {
    return (
      <div className="animate-fade-in w-full max-w-xl mx-auto py-8 text-center space-y-6">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2a4d69]/10 text-[#2a4d69]">
          <Puzzle className="h-7 w-7" aria-hidden="true" />
        </div>
        <div className="space-y-3">
          <h1 className="text-3xl sm:text-4xl font-black font-display tracking-tight text-slate-900 text-balance">
            Fill in the Blanks
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto text-pretty">
            {ROUND_LENGTH} acronyms, each missing a letter or two. Read the clue
            and fill in what&apos;s missing — with the full name available if you
            get stuck.
          </p>
        </div>
        <button
          type="button"
          onClick={startRound}
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#2a4d69] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#1d354b] transition active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40"
          id="guess-start-btn"
        >
          Start Game
        </button>
      </div>
    );
  }

  // ---- Score / finished screen --------------------------------------------
  if (status === "finished") {
    return (
      <RoundComplete
        score={score}
        total={rounds.length}
        onRestart={startRound}
        restartId="guess-restart-btn"
      />
    );
  }

  if (!round) return null;

  const announcement = answered
    ? isCorrect
      ? `Correct — ${round.entry.acronym} stands for ${round.entry.fullName}`
      : `Not quite — the answer is ${round.entry.acronym}, ${round.entry.fullName}`
    : "";

  // ---- Active question ----------------------------------------------------
  return (
    <div className="animate-fade-in w-full max-w-xl mx-auto py-4 space-y-6">
      <h1 className="sr-only">Fill in the Blanks</h1>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {/* Progress + running score */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="font-mono text-slate-600 uppercase tracking-widest tabular-nums">
            Question {current + 1} / {rounds.length}
          </span>
          <span className="text-slate-600 tabular-nums">
            Score: <strong className="text-[#2a4d69]">{score}</strong>
          </span>
        </div>
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-valuenow={current + (answered ? 1 : 0)}
          aria-valuemin={0}
          aria-valuemax={rounds.length}
          aria-label="Round progress"
        >
          <div
            className="h-full rounded-full bg-[#2a4d69] transition-[width] duration-300 ease-out"
            style={{
              width: `${((current + (answered ? 1 : 0)) / rounds.length) * 100}%`,
            }}
          />
        </div>
      </div>

      {/* Acronym with blanks */}
      <div className="rounded-xl border border-[#e0e0e0] bg-white p-6 text-center shadow-xs">
        <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider font-mono">
          Fill in the missing letter{round.blanks.length > 1 ? "s" : ""}
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 font-display">
          {[...round.entry.acronym].map((ch, i) => {
            if (round.blanks.includes(i)) {
              const typed = inputs[i] ?? "";
              const slotCorrect = typed.toUpperCase() === ch.toUpperCase();
              const ring = !answered
                ? "border-[#adc2d2] focus:border-[#2a4d69] focus:ring-2 focus:ring-[#2a4d69]/20"
                : slotCorrect
                  ? "border-emerald-400 bg-emerald-50 text-emerald-700"
                  : "border-red-300 bg-red-50 text-red-700";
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
                  value={typed}
                  disabled={answered}
                  onChange={(e) => setLetter(i, e.target.value)}
                  onKeyDown={(e) => onKeyDown(i, e)}
                  aria-label={`Missing letter ${round.blanks.indexOf(i) + 1}`}
                  className={`h-14 w-12 rounded-lg border-2 text-center text-3xl font-black uppercase text-slate-900 outline-none transition ${ring}`}
                />
              );
            }
            if (ch === " ") return <span key={`${current}-${i}`} className="w-2" />;
            return (
              <span
                key={`${current}-${i}`}
                className="text-4xl font-black tracking-tight text-slate-900"
              >
                {ch}
              </span>
            );
          })}
        </div>
        {answered && (
          <div className="mt-4 flex flex-col items-center gap-1.5">
            {isCorrect ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                <Check className="h-4 w-4" aria-hidden="true" /> Correct
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
                <X className="h-4 w-4" aria-hidden="true" /> Not quite
              </span>
            )}
            <p className="text-sm font-bold text-slate-700 text-balance">
              {round.entry.acronym} — {round.entry.fullName}
            </p>
          </div>
        )}
      </div>

      {/* Clue shown upfront by default, with an optional full-name reveal */}
      <div className="rounded-xl border border-[#adc2d2]/30 bg-slate-50/60 p-4 space-y-3">
        <div>
          <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider font-mono">
            Clue
          </p>
          <p className="mt-1 text-sm leading-relaxed text-slate-600 text-pretty">
            {round.entry.description}
          </p>
        </div>
        {!answered &&
          (showFullName ? (
            <div>
              <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider font-mono">
                Full name
              </p>
              <p className="mt-1 text-sm font-bold text-slate-700 text-pretty">
                {round.entry.fullName}
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowFullName(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-1 -mx-1 text-xs font-bold text-[#2a4d69] hover:text-[#1d354b] transition active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40"
              id="guess-fullname-btn"
            >
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              Still stuck? Show full name
            </button>
          ))}
      </div>

      {/* Check / advance */}
      <div className="flex items-center justify-end">
        {answered ? (
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#2a4d69] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#1d354b] transition active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40"
            id="guess-next-btn"
          >
            {current + 1 >= rounds.length ? "See Results" : "Next"}
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCheck}
            disabled={!allFilled}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#2a4d69] px-6 py-2.5 text-xs font-bold text-white transition active:scale-[0.96] enabled:hover:bg-[#1d354b] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 disabled:opacity-40 disabled:cursor-not-allowed"
            id="guess-check-btn"
          >
            Check
          </button>
        )}
      </div>
    </div>
  );
}
