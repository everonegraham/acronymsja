"use client";

import { useState, useCallback, useEffect } from "react";
import { factualAcronyms } from "../lib/acronyms";
import {
  buildQuizRound,
  type QuizOption,
  type QuizQuestion,
} from "../lib/games";
import RoundComplete from "./RoundComplete";
import { Brain, Check, X, ChevronRight } from "lucide-react";

const ROUND_LENGTH = 10;

type Status = "idle" | "playing" | "finished";

export default function Quiz() {
  const [status, setStatus] = useState<Status>("idle");
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [current, setCurrent] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  // Questions are generated here (in an event handler, never during render) so
  // the random picks can't cause an SSR/client hydration mismatch.
  const startRound = useCallback(() => {
    setQuestions(buildQuizRound(factualAcronyms, ROUND_LENGTH));
    setCurrent(0);
    setSelectedKey(null);
    setScore(0);
    setStatus("playing");
  }, []);

  const question = questions[current];
  const answered = selectedKey !== null;

  const handleAnswer = useCallback(
    (option: QuizOption) => {
      if (answered) return; // lock the answer once chosen
      setSelectedKey(option.key);
      if (option.correct) setScore((s) => s + 1);
    },
    [answered],
  );

  const handleNext = useCallback(() => {
    if (current + 1 >= questions.length) {
      setStatus("finished");
      return;
    }
    setCurrent((c) => c + 1);
    setSelectedKey(null);
  }, [current, questions.length]);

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

  // ---- Intro / idle screen ------------------------------------------------
  if (status === "idle") {
    return (
      <div className="animate-fade-in w-full max-w-xl mx-auto py-8 text-center space-y-6">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2a4d69]/10 text-[#2a4d69]">
          <Brain className="h-7 w-7" aria-hidden="true" />
        </div>
        <div className="space-y-3">
          <h1 className="text-3xl sm:text-4xl font-black font-display tracking-tight text-slate-900 text-balance">
            Test Your Knowledge
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto text-pretty">
            {ROUND_LENGTH} multiple-choice questions. We&apos;ll show you a Jamaican
            acronym — you pick what it stands for. See how many you can get right.
          </p>
        </div>
        <button
          type="button"
          onClick={startRound}
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#2a4d69] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#1d354b] transition active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40"
          id="quiz-start-btn"
        >
          Start Quiz
        </button>
      </div>
    );
  }

  // ---- Score / finished screen --------------------------------------------
  if (status === "finished") {
    return (
      <RoundComplete
        score={score}
        total={questions.length}
        onRestart={startRound}
        restartId="quiz-restart-btn"
      />
    );
  }

  if (!question) return null;

  const pickedOption = question.options.find((o) => o.key === selectedKey);
  const announcement =
    answered && pickedOption
      ? pickedOption.correct
        ? `Correct — ${question.acronym} stands for ${question.fullName}.`
        : `Not quite — ${question.acronym} stands for ${question.fullName}.`
      : "";

  // ---- Active question ----------------------------------------------------
  return (
    <div className="animate-fade-in w-full max-w-xl mx-auto py-4 space-y-6">
      <h1 className="sr-only">Test Your Knowledge</h1>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {/* Progress + running score */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="font-mono text-slate-600 uppercase tracking-widest tabular-nums">
            Question {current + 1} / {questions.length}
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
          aria-valuemax={questions.length}
          aria-label="Quiz progress"
        >
          <div
            className="h-full rounded-full bg-[#2a4d69] transition-[width] duration-300 ease-out"
            style={{
              width: `${((current + (answered ? 1 : 0)) / questions.length) * 100}%`,
            }}
          />
        </div>
      </div>

      {/* Prompt */}
      <div className="rounded-xl border border-[#e0e0e0] bg-white p-6 text-center shadow-xs">
        <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider font-mono">
          What does this stand for?
        </p>
        <p className="mt-2 text-4xl font-black font-display tracking-tight text-slate-900">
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
            "border-[#e0e0e0] bg-white hover:border-[#adc2d2] hover:shadow-xs";
          let keycapState =
            "border-[#e0e0e0] bg-slate-50 text-slate-600 group-hover:border-[#adc2d2] group-hover:text-[#2a4d69]";

          if (answered) {
            if (option.correct) {
              state = "border-emerald-400 bg-emerald-50 text-emerald-900";
              keycapState = "border-emerald-300 bg-emerald-100/80 text-emerald-800";
            } else if (isPicked) {
              state = "border-red-300 bg-red-50 text-red-900";
              keycapState = "border-red-300 bg-red-100/80 text-red-800";
            } else {
              state = "border-[#e0e0e0] bg-white opacity-60";
              keycapState = "border-[#e0e0e0] bg-slate-50 text-slate-500";
            }
          }

          return (
            <button
              key={option.key}
              type="button"
              onClick={() => handleAnswer(option)}
              disabled={answered}
              className={`group flex min-h-[44px] items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left text-sm font-medium text-slate-700 transition active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 disabled:cursor-default ${state}`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span
                  aria-hidden="true"
                  className={`hidden sm:inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border font-mono text-[11px] font-bold tabular-nums transition-colors ${keycapState}`}
                >
                  {index + 1}
                </span>
                <span className="text-pretty">{option.label}</span>
              </span>
              {answered && option.correct && (
                <Check className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              )}
              {answered && isPicked && !option.correct && (
                <X className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {/* Reveal + advance */}
      {answered && (
        <div className="animate-fade-in space-y-4">
          <div className="rounded-xl border border-[#adc2d2]/30 bg-slate-50/60 p-4">
            <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider font-mono">
              {question.acronym} — {question.fullName}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 line-clamp-4 text-pretty">
              {question.description}
            </p>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#2a4d69] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#1d354b] transition active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40"
              id="quiz-next-btn"
            >
              {current + 1 >= questions.length ? "See Results" : "Next"}
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
