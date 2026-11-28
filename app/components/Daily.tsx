"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { acronymsData, CATEGORY_META } from "../lib/acronyms";
import type { Acronym } from "../lib/acronyms";
import {
  buildShareText,
  computeStreak,
  getDailyPool,
  jamaicaDayKey,
  pickDailyEntry,
  type DailyStatus,
} from "../lib/daily";
import { siteConfig } from "../lib/site";
import Confetti from "./Confetti";
import {
  Target,
  Check,
  X,
  Lock,
  Calendar,
  CornerDownLeft,
  Share2,
  ChevronRight,
} from "lucide-react";

const MAX_GUESSES = 3;

const POOL = getDailyPool(acronymsData);

// Compare ignoring case and any non-alphanumerics, so "HEART/NSTA" matches
// "heart nsta", "heartnsta", etc.
function normalize(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

type Status = DailyStatus;

interface SavedState {
  entryId: string;
  guesses: string[];
  status: Status;
}

// Validate untrusted JSON from localStorage before trusting any of its fields.
function parseSavedState(raw: string | null): SavedState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      "entryId" in parsed &&
      "guesses" in parsed &&
      "status" in parsed &&
      typeof parsed.entryId === "string" &&
      Array.isArray(parsed.guesses) &&
      parsed.guesses.every((g): g is string => typeof g === "string") &&
      (parsed.status === "playing" ||
        parsed.status === "won" ||
        parsed.status === "lost")
    ) {
      return {
        entryId: parsed.entryId,
        guesses: parsed.guesses,
        status: parsed.status,
      };
    }
  } catch {
    /* ignore malformed storage */
  }
  return null;
}

// Read one day's saved result. Returns null when storage is blocked or malformed.
function readSavedStatus(dayKey: string): DailyStatus | null {
  try {
    const saved = parseSavedState(localStorage.getItem(`acronyms-daily-v2-${dayKey}`));
    return saved ? saved.status : null;
  } catch {
    return null;
  }
}

export default function Daily() {
  const [entry, setEntry] = useState<Acronym | null>(null);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [status, setStatus] = useState<Status>("playing");
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [ready, setReady] = useState(false);
  const [storageKey, setStorageKey] = useState("");
  const [today, setToday] = useState("");
  const [shareState, setShareState] = useState<"idle" | "copied" | "failed">("idle");
  const shareTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Resolve today's puzzle and restore any saved progress — done after mount so
  // the date-dependent pick can't cause an SSR/client hydration mismatch.
  useEffect(() => {
    const key = jamaicaDayKey(new Date());
    const lsKey = `acronyms-daily-v2-${key}`;
    let saved: SavedState | null = null;
    try {
      saved = parseSavedState(localStorage.getItem(lsKey));
    } catch {
      /* ignore blocked storage */
    }
    // A player who has started keeps their puzzle, even if a data update would now
    // pick a different answer for today. Progress for a removed entry is dropped.
    const started = saved ? POOL.find((a) => a.id === saved.entryId) : undefined;
    // Date- and storage-derived state is only knowable on the client, so it must
    // be set here after mount — the static prerender has no date or localStorage.
    /* eslint-disable react-hooks/set-state-in-effect */
    setEntry(started ?? pickDailyEntry(key, POOL));
    setStorageKey(lsKey);
    setToday(key);
    if (saved && started) {
      setGuesses(saved.guesses);
      setStatus(saved.status);
    }
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    return () => {
      if (shareTimer.current) clearTimeout(shareTimer.current);
    };
  }, []);

  const persist = useCallback(
    (next: SavedState) => {
      if (!storageKey) return;
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        /* storage may be unavailable (private mode) — game still works in-session */
      }
    },
    [storageKey],
  );

  const submitGuess = () => {
    if (status !== "playing" || !entry) return;
    const value = input.trim();
    if (!value) return;

    const normalized = normalize(value);
    if (!normalized) {
      const msg = "Type letters or numbers for the acronym.";
      setFeedback(msg);
      setAnnouncement(msg);
      return;
    }

    if (guesses.some((g) => normalize(g) === normalized)) {
      setFeedback("You already tried that acronym.");
      setAnnouncement(`You already tried ${value.toUpperCase()}. No guess was used.`);
      return;
    }

    const nextGuesses = [...guesses, value];
    const correct = normalized === normalize(entry.acronym);
    const nextStatus: Status = correct
      ? "won"
      : nextGuesses.length >= MAX_GUESSES
        ? "lost"
        : "playing";

    setFeedback("");
    setGuesses(nextGuesses);
    setStatus(nextStatus);
    setInput("");
    persist({ entryId: entry.id, guesses: nextGuesses, status: nextStatus });

    if (nextStatus === "won") {
      const count = nextGuesses.length;
      setAnnouncement(
        `Solved in ${count} ${count === 1 ? "guess" : "guesses"}! ${entry.acronym} stands for ${entry.fullName}.`,
      );
    } else if (nextStatus === "lost") {
      setAnnouncement(`Out of guesses. The answer was ${entry.acronym}, ${entry.fullName}.`);
    } else {
      const nextRemaining = MAX_GUESSES - nextGuesses.length;
      setAnnouncement(
        `Not ${value.toUpperCase()}. ${nextRemaining} ${nextRemaining === 1 ? "guess" : "guesses"} left.`,
      );
    }
  };

  // Phones open the share sheet; elsewhere the result is copied. Closing the share
  // sheet counts as a normal cancel, not an error.
  const handleShare = async () => {
    const text = buildShareText({
      dayKey: today,
      won: status === "won",
      guessCount: guesses.length,
      maxGuesses: MAX_GUESSES,
      url: siteConfig.url,
    });
    try {
      if (navigator.share) {
        await navigator.share({ text });
        setAnnouncement("Daily puzzle result shared.");
        return;
      }
      await navigator.clipboard.writeText(text);
      setShareState("copied");
      setAnnouncement("Daily puzzle result copied to clipboard.");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setShareState("failed");
      setAnnouncement("Couldn't share your result. Please try again.");
    }
    if (shareTimer.current) clearTimeout(shareTimer.current);
    shareTimer.current = setTimeout(() => {
      setShareState("idle");
      shareTimer.current = null;
    }, 2500);
  };

  const finished = status !== "playing";
  const remaining = MAX_GUESSES - guesses.length;
  const streak = today ? computeStreak(today, readSavedStatus) : 0;

  return (
    <div className="animate-fade-in w-full max-w-xl mx-auto py-4 space-y-6">
      {ready && entry && status === "won" && guesses.length === 1 && <Confetti />}

      {/* Live screen-reader updates for guesses, duplicate warnings, outcome, and sharing */}
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {/* Header — always rendered immediately during SSR */}
      <div className="text-center space-y-3">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2a4d69]/10 text-[#2a4d69]">
          <Target className="h-7 w-7" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-3xl sm:text-4xl font-black font-display tracking-tight text-slate-900 text-balance">
            Daily Puzzle
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto text-pretty">
            One Jamaican acronym a day. Read the clue and name it in three guesses,
            with no letters or blanks to help you.
          </p>
        </div>
      </div>

      {!ready || !entry ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading today's puzzle">
          <div className="h-40 rounded-xl border border-[#e0e0e0] bg-white animate-pulse" />
          <div className="h-12 rounded-lg border border-[#e0e0e0] bg-white animate-pulse" />
        </div>
      ) : (
        <>
          {/* Clue card */}
          <div className="rounded-xl border border-[#e0e0e0] bg-white p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${CATEGORY_META[entry.category].badge}`}
              >
                {CATEGORY_META[entry.category].label}
              </span>
              {entry.established && (
                <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 font-mono tabular-nums">
                  <Calendar className="h-2.5 w-2.5" aria-hidden="true" />
                  Est. {entry.established}
                </span>
              )}
              {!finished && streak >= 2 && (
                <span className="sm:ml-auto inline-flex items-center rounded-full bg-[#2a4d69]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#2a4d69] tabular-nums">
                  {streak}-day streak — keep it going
                </span>
              )}
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider font-mono">
                The clue
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700 text-pretty">
                {entry.description}
              </p>
            </div>
          </div>

          {/* Input / result — stays in a fixed spot; guesses render below it so the
              typing area never gets pushed down as attempts accumulate. */}
          {!finished ? (
            <div className="space-y-3">
              <div className="flex items-stretch gap-2">
                <input
                  type="text"
                  autoFocus
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    if (feedback) setFeedback("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") submitGuess();
                  }}
                  placeholder="Type the acronym…"
                  aria-label="Your guess"
                  aria-describedby={feedback ? "daily-feedback" : undefined}
                  className="flex-1 min-w-0 min-h-[44px] rounded-lg border border-[#e0e0e0] bg-[#fdfdfd] px-4 py-3 text-base sm:text-sm font-bold uppercase tracking-wide text-slate-900 placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500 focus:bg-white focus:border-[#2a4d69] focus:ring-2 focus:ring-[#adc2d2]/30 focus:outline-none transition"
                  id="daily-input"
                />
                <button
                  type="button"
                  onClick={submitGuess}
                  disabled={!input.trim()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#2a4d69] px-5 text-xs font-bold text-white transition active:scale-[0.96] enabled:hover:bg-[#1d354b] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 disabled:opacity-40 disabled:cursor-not-allowed"
                  id="daily-submit-btn"
                >
                  Guess
                  <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              {feedback && (
                <p
                  id="daily-feedback"
                  className="text-center text-xs font-semibold text-red-700"
                >
                  {feedback}
                </p>
              )}
              {/* Attempts indicator */}
              <div className="flex items-center justify-center gap-1.5">
                {Array.from({ length: MAX_GUESSES }).map((_, i) => (
                  <span
                    key={i}
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full transition-colors ${
                      i < guesses.length ? "bg-red-400" : "bg-slate-200"
                    }`}
                  />
                ))}
                <span className="ml-1.5 text-xs text-slate-600 font-mono tabular-nums">
                  {remaining} left
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[#e0e0e0] bg-slate-50/60 p-6 text-center space-y-2">
              {status === "won" ? (
                <p className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700">
                  <Check className="h-4 w-4" aria-hidden="true" /> Solved in{" "}
                  {guesses.length} {guesses.length === 1 ? "guess" : "guesses"}!
                </p>
              ) : (
                <p className="inline-flex items-center gap-1.5 text-sm font-bold text-red-700">
                  <X className="h-4 w-4" aria-hidden="true" /> Out of guesses
                </p>
              )}
              <p className="text-2xl font-black font-display tracking-tight text-slate-900">
                {entry.acronym}
              </p>
              <p className="text-sm font-bold text-slate-700 text-balance">
                {entry.fullName}
              </p>
              {streak >= 2 && (
                <p className="pt-1">
                  <span className="inline-flex items-center rounded-full bg-[#2a4d69]/10 px-2.5 py-0.5 text-xs font-bold text-[#2a4d69] tabular-nums">
                    {streak}-day streak
                  </span>
                </p>
              )}
              <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex w-full sm:w-auto min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#adc2d2] hover:bg-slate-50 text-slate-700 font-bold text-xs px-5 py-2.5 transition duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40"
                  id="daily-share-btn"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {shareState === "copied"
                    ? "Copied"
                    : shareState === "failed"
                      ? "Couldn't share. Try again"
                      : "Share result"}
                </button>
                <Link
                  href={`/?id=${encodeURIComponent(entry.id)}`}
                  id="daily-entry-link"
                  className="inline-flex w-full sm:w-auto min-h-[44px] items-center justify-center gap-1 rounded-lg px-4 py-2.5 text-xs font-bold text-[#2a4d69] hover:bg-[#2a4d69]/5 hover:text-[#1d354b] transition active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40"
                >
                  View full entry
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <p className="flex items-center justify-center gap-1.5 pt-2 text-xs text-slate-600 font-mono">
                <Lock className="h-3 w-3" aria-hidden="true" />
                New puzzle at midnight Jamaica time
              </p>
            </div>
          )}

          {/* Guess history — compact chips that wrap, instead of full-width bars.
              Hidden on a win: the answer card already shows the solved acronym, so
              the matching chip would just be a redundant duplicate. */}
          {guesses.length > 0 && status !== "won" && (
            <div className="flex flex-wrap justify-center gap-2">
              {guesses.map((g, i) => {
                const correct = normalize(g) === normalize(entry.acronym);
                return (
                  <span
                    key={i}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold uppercase tracking-wide ring-1 ${
                      correct
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                        : "bg-red-50 text-red-700 ring-red-200"
                    }`}
                  >
                    <span className={correct ? "" : "line-through decoration-red-400/70"}>
                      {g}
                    </span>
                    {correct ? (
                      <Check className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <X className="h-3 w-3" aria-hidden="true" />
                    )}
                  </span>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
