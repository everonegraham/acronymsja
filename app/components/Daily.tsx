"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { acronymsData, CATEGORY_META } from "../lib/acronyms";
import type { Acronym } from "../lib/acronyms";
import {
  buildShareText,
  computeDailyStats,
  formatCountdown,
  getDailyPool,
  jamaicaDayKey,
  msUntilNextJamaicaDay,
  pickDailyEntry,
  type DailyStats,
  type DailyStatus,
  type SavedDailySummary,
} from "../lib/daily";
import { siteConfig } from "../lib/site";
import Confetti from "./Confetti";
import {
  Target,
  Check,
  X,
  Clock,
  Calendar,
  CornerDownLeft,
  Share2,
  ChevronRight,
} from "lucide-react";

const MAX_GUESSES = 3;
const DAILY_KEY_PREFIX = "acronyms-daily-v2-";
const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

const POOL = getDailyPool(acronymsData);

const EMPTY_STATS: DailyStats = {
  played: 0,
  won: 0,
  winRate: 0,
  currentStreak: 0,
  bestStreak: 0,
  distribution: [0, 0, 0],
};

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

// Read every saved daily record from localStorage. Safely returns an empty map
// when storage is unavailable or entries are malformed.
function readAllDailyRecords(): Record<string, SavedDailySummary> {
  const records: Record<string, SavedDailySummary> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(DAILY_KEY_PREFIX)) continue;
      const dayKey = key.slice(DAILY_KEY_PREFIX.length);
      if (!DAY_KEY_RE.test(dayKey)) continue;
      const saved = parseSavedState(localStorage.getItem(key));
      if (!saved) continue;
      records[dayKey] = {
        status: saved.status,
        guessCount: saved.guesses.length,
      };
    }
  } catch {
    /* ignore blocked storage */
  }
  return records;
}

function loadDailyForDay(dayKey: string): {
  entry: Acronym;
  storageKey: string;
  guesses: string[];
  status: Status;
  stats: DailyStats;
} {
  const lsKey = `${DAILY_KEY_PREFIX}${dayKey}`;
  let saved: SavedState | null = null;
  try {
    saved = parseSavedState(localStorage.getItem(lsKey));
  } catch {
    /* ignore blocked storage */
  }
  // A player who has started keeps their puzzle, even if a data update would now
  // pick a different answer for today. Progress for a removed entry is dropped.
  const started = saved ? POOL.find((a) => a.id === saved.entryId) : undefined;
  const entry = started ?? pickDailyEntry(dayKey, POOL);
  const guesses = saved && started ? saved.guesses : [];
  const status: Status = saved && started ? saved.status : "playing";
  const records = readAllDailyRecords();
  const stats = computeDailyStats(dayKey, records);
  return { entry, storageKey: lsKey, guesses, status, stats };
}

export default function Daily() {
  const [entry, setEntry] = useState<Acronym | null>(null);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [status, setStatus] = useState<Status>("playing");
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [shareAnnouncement, setShareAnnouncement] = useState("");
  const [ready, setReady] = useState(false);
  const [storageKey, setStorageKey] = useState("");
  const [today, setToday] = useState("");
  const [stats, setStats] = useState<DailyStats>(EMPTY_STATS);
  const [countdownMs, setCountdownMs] = useState<number>(0);
  const [shareState, setShareState] = useState<"idle" | "copied" | "failed">("idle");
  const shareTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const announceRaf = useRef<number | null>(null);
  const shareAnnounceRaf = useRef<number | null>(null);
  const lastAnnouncement = useRef("");
  const lastShareAnnouncement = useRef("");
  const resultRef = useRef<HTMLDivElement | null>(null);
  const shouldFocusResult = useRef(false);

  const announce = useCallback((message: string) => {
    if (announceRaf.current !== null) {
      cancelAnimationFrame(announceRaf.current);
      announceRaf.current = null;
    }
    if (message && message === lastAnnouncement.current) {
      setAnnouncement("");
      announceRaf.current = requestAnimationFrame(() => {
        setAnnouncement(message);
        announceRaf.current = null;
      });
    } else {
      lastAnnouncement.current = message;
      setAnnouncement(message);
    }
  }, []);

  const announceShare = useCallback((message: string) => {
    if (shareAnnounceRaf.current !== null) {
      cancelAnimationFrame(shareAnnounceRaf.current);
      shareAnnounceRaf.current = null;
    }
    if (message && message === lastShareAnnouncement.current) {
      setShareAnnouncement("");
      shareAnnounceRaf.current = requestAnimationFrame(() => {
        setShareAnnouncement(message);
        shareAnnounceRaf.current = null;
      });
    } else {
      lastShareAnnouncement.current = message;
      setShareAnnouncement(message);
    }
  }, []);

  // Resolve today's puzzle and restore any saved progress — done after mount so
  // the date-dependent pick can't cause an SSR/client hydration mismatch.
  useEffect(() => {
    const now = new Date();
    const key = jamaicaDayKey(now);
    const loaded = loadDailyForDay(key);
    // Date- and storage-derived state is only knowable on the client, so it must
    // be set here after mount — the static prerender has no date or localStorage.
    /* eslint-disable react-hooks/set-state-in-effect */
    setEntry(loaded.entry);
    setStorageKey(loaded.storageKey);
    setToday(key);
    setGuesses(loaded.guesses);
    setStatus(loaded.status);
    setStats(loaded.stats);
    setCountdownMs(msUntilNextJamaicaDay(now));
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Tick the countdown every second while finished, and seamlessly roll over to
  // the new day's puzzle if midnight Jamaica time passes while the tab is open.
  useEffect(() => {
    if (!ready || !today) return;
    const tick = () => {
      const now = new Date();
      const currentKey = jamaicaDayKey(now);
      if (currentKey !== today) {
        const loaded = loadDailyForDay(currentKey);
        setEntry(loaded.entry);
        setStorageKey(loaded.storageKey);
        setToday(currentKey);
        setGuesses(loaded.guesses);
        setStatus(loaded.status);
        setStats(loaded.stats);
        setInput("");
        setFeedback("");
        setShareState("idle");
        setShareAnnouncement("");
        lastShareAnnouncement.current = "";
        setCountdownMs(msUntilNextJamaicaDay(now));
        announce("A new Daily Puzzle is ready.");
        return;
      }
      if (status !== "playing") {
        setCountdownMs(msUntilNextJamaicaDay(now));
      }
    };
    const interval = setInterval(tick, 1000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [ready, today, status, announce]);

  useEffect(() => {
    if (status !== "playing" && shouldFocusResult.current) {
      shouldFocusResult.current = false;
      resultRef.current?.focus({ preventScroll: true });
    }
  }, [status]);

  useEffect(() => {
    return () => {
      if (shareTimer.current) clearTimeout(shareTimer.current);
      if (announceRaf.current !== null) cancelAnimationFrame(announceRaf.current);
      if (shareAnnounceRaf.current !== null) cancelAnimationFrame(shareAnnounceRaf.current);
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
      announce(msg);
      return;
    }

    if (guesses.some((g) => normalize(g) === normalized)) {
      setFeedback("You already tried that acronym.");
      announce(`Duplicate guess: you already tried ${value.toUpperCase()}. No guess was used.`);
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

    let nextStats = stats;
    if (nextStatus !== "playing") {
      shouldFocusResult.current = true;
      setCountdownMs(msUntilNextJamaicaDay(new Date()));
      const records = readAllDailyRecords();
      if (today) {
        records[today] = { status: nextStatus, guessCount: nextGuesses.length };
        nextStats = computeDailyStats(today, records);
        setStats(nextStats);
      }
    }

    if (nextStatus === "won") {
      const count = nextGuesses.length;
      const streakNote =
        nextStats.currentStreak > 0
          ? ` Current streak: ${nextStats.currentStreak} ${nextStats.currentStreak === 1 ? "day" : "days"}.`
          : "";
      announce(
        `Guess ${count} of ${MAX_GUESSES}: Correct! Solved in ${count} ${count === 1 ? "guess" : "guesses"}. ${entry.acronym} stands for ${entry.fullName}.${streakNote}`,
      );
    } else if (nextStatus === "lost") {
      announce(
        `Guess ${nextGuesses.length} of ${MAX_GUESSES}: ${value.toUpperCase()} is incorrect. Out of guesses. The answer was ${entry.acronym}, ${entry.fullName}. Current streak: ${nextStats.currentStreak}.`,
      );
    } else {
      const nextRemaining = MAX_GUESSES - nextGuesses.length;
      announce(
        `Guess ${nextGuesses.length} of ${MAX_GUESSES}: ${value.toUpperCase()} is incorrect. ${nextRemaining} ${nextRemaining === 1 ? "guess" : "guesses"} left.`,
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
        announceShare("Daily puzzle result shared.");
      } else {
        await navigator.clipboard.writeText(text);
        setShareState("copied");
        announceShare("Daily puzzle result copied to clipboard.");
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setShareState("failed");
      announceShare("Couldn't share your result. Please try again.");
    }
    if (shareTimer.current) clearTimeout(shareTimer.current);
    shareTimer.current = setTimeout(() => {
      setShareState("idle");
      setShareAnnouncement("");
      lastShareAnnouncement.current = "";
      shareTimer.current = null;
    }, 2500);
  };

  const finished = status !== "playing";
  const remaining = MAX_GUESSES - guesses.length;
  const streak = stats.currentStreak;
  const maxDistribution = Math.max(1, ...stats.distribution);
  const todayWinningBucket =
    status === "won" ? Math.min(MAX_GUESSES, Math.max(1, guesses.length)) : null;

  return (
    <div className="animate-fade-in w-full max-w-xl mx-auto py-4 space-y-6">
      {ready && entry && status === "won" && guesses.length === 1 && <Confetti />}

      {/* Live screen-reader updates for guesses, duplicate warnings, and outcome */}
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      {/* Dedicated live region for share / clipboard copy feedback */}
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {shareAnnouncement}
      </p>

      {/* Header — always rendered immediately during SSR */}
      <div className="text-center space-y-3">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#2a4d69] to-[#1a354c] text-[#81b29a] shadow-xs ring-4 ring-[#2a4d69]/5 dark:ring-[#81b29a]/10">
          <Target className="h-7 w-7" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-3xl sm:text-4xl font-black font-display tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Daily Puzzle
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto text-pretty">
            One Jamaican acronym a day. Read the clue and name it in three guesses,
            with no letters or blanks to help you.
          </p>
        </div>
      </div>

      {!ready || !entry ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading today's puzzle">
          <div className="surface-card h-40 rounded-2xl animate-pulse" />
          <div className="surface-card h-12 rounded-xl animate-pulse" />
        </div>
      ) : (
        <>
          {/* Clue card */}
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${CATEGORY_META[entry.category].badge}`}
              >
                {CATEGORY_META[entry.category].label}
              </span>
              {entry.established && (
                <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300 font-mono tabular-nums">
                  <Calendar className="h-2.5 w-2.5" aria-hidden="true" />
                  Est. {entry.established}
                </span>
              )}
              {!finished && streak >= 2 && (
                <span className="sm:ml-auto inline-flex items-center rounded-full bg-[#2a4d69]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#2a4d69] dark:bg-[#81b29a]/15 dark:text-[#bfe0cf] tabular-nums">
                  {streak}-day streak — keep it going
                </span>
              )}
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider font-mono">
                The clue
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200 text-pretty">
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
                  className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-[#e0e0e0] bg-white px-4 py-3 text-base sm:text-sm font-bold uppercase tracking-wide text-slate-900 placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500 focus:bg-white focus:border-[#2a4d69] focus:ring-2 focus:ring-[#adc2d2]/30 focus:outline-none dark:border-white/15 dark:bg-[#0b1118] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:bg-[#15202b] dark:focus:border-[#81b29a] dark:focus:ring-[#81b29a]/25 transition-[background-color,border-color,color,box-shadow] duration-150"
                  id="daily-input"
                />
                <button
                  type="button"
                  onClick={submitGuess}
                  disabled={!input.trim()}
                  className="inline-flex shrink-0 min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#2a4d69] pl-5 pr-4 text-xs font-bold text-white transition-[background-color,border-color,color,transform,scale,box-shadow] duration-150 enabled:active:scale-[0.96] enabled:hover:bg-[#1d354b] dark:bg-[#2a4d69] dark:enabled:hover:bg-[#355f80] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#8ab8dc]/60 disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 disabled:opacity-100 disabled:cursor-not-allowed"
                  id="daily-submit-btn"
                >
                  Guess
                  <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              {feedback && (
                <p
                  id="daily-feedback"
                  className="text-center text-xs font-semibold text-red-700 dark:text-red-300"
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
                      i < guesses.length
                        ? "bg-red-400 dark:bg-red-400"
                        : "bg-slate-200 dark:bg-slate-700"
                    }`}
                  />
                ))}
                <span className="ml-1.5 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                  {remaining} left
                </span>
              </div>
            </div>
          ) : (
            <div
              ref={resultRef}
              tabIndex={-1}
              className="surface-card rounded-2xl p-6 text-center space-y-2 focus:outline-none"
            >
              {status === "won" ? (
                <p className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                  <Check className="h-4 w-4" aria-hidden="true" /> Solved in{" "}
                  {guesses.length} {guesses.length === 1 ? "guess" : "guesses"}!
                </p>
              ) : (
                <p className="inline-flex items-center gap-1.5 text-sm font-bold text-red-700 dark:text-red-300">
                  <X className="h-4 w-4" aria-hidden="true" /> Out of guesses
                </p>
              )}
              <p className="text-2xl font-black font-display tracking-tight text-slate-900 dark:text-slate-100">
                {entry.acronym}
              </p>
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200 text-balance">
                {entry.fullName}
              </p>
              {streak >= 2 && (
                <p className="pt-1">
                  <span className="inline-flex items-center rounded-full bg-[#2a4d69]/10 px-2.5 py-0.5 text-xs font-bold text-[#2a4d69] dark:bg-[#81b29a]/15 dark:text-[#81b29a] tabular-nums">
                    {streak}-day streak
                  </span>
                </p>
              )}
              <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex w-full sm:w-auto min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#e0e0e0] bg-white hover:border-[#adc2d2] hover:bg-slate-50 text-slate-700 dark:border-white/12 dark:bg-[#0b1118] dark:text-slate-200 dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] font-bold text-xs pl-4 pr-5 py-2.5 transition-[background-color,border-color,color,transform,scale,box-shadow] duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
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
                  className="group inline-flex w-full sm:w-auto min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-xl pl-4 pr-3 py-2.5 text-xs font-bold text-[#2a4d69] hover:bg-[#2a4d69]/5 hover:text-[#1d354b] dark:border dark:border-white/12 dark:bg-[#0b1118] dark:text-slate-200 dark:hover:border-[#81b29a]/50 dark:hover:bg-[#1d2c3b] dark:hover:text-slate-100 transition-[background-color,border-color,color,transform,scale,box-shadow] duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 dark:focus-visible:ring-[#81b29a]/50"
                >
                  View full entry
                  <ChevronRight
                    className="h-3.5 w-3.5 transition-[transform,translate] duration-150 ease-[var(--ease-ui)] group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>
              <p
                className="flex items-center justify-center gap-1.5 pt-2 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums"
                id="daily-countdown"
              >
                <Clock className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <span>
                  Next puzzle in{" "}
                  <time
                    dateTime={`PT${Math.max(0, Math.ceil(countdownMs / 1000))}S`}
                    className="font-bold text-slate-800 dark:text-slate-200"
                  >
                    {formatCountdown(countdownMs)}
                  </time>
                </span>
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
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-400/30"
                        : "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/50 dark:text-red-300 dark:ring-red-400/30"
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

          {/* Lifetime daily stats — shown once today's puzzle is complete */}
          {finished && (
            <div
              className="surface-card rounded-2xl p-5 sm:p-6 space-y-5"
              id="daily-stats-card"
            >
              <div className="space-y-3">
                <h2 className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider font-mono">
                  Your Daily Stats
                </h2>
                <dl className="grid grid-cols-4 gap-2 text-center">
                  {[
                    { label: "Played", value: String(stats.played) },
                    { label: "Win %", value: `${stats.winRate}%` },
                    { label: "Streak", value: String(stats.currentStreak) },
                    { label: "Best", value: String(stats.bestStreak) },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="flex flex-col-reverse rounded-xl border border-slate-200/70 bg-slate-50/80 dark:border-transparent dark:bg-[#0e151d] dark:ring-1 dark:ring-white/8 px-2 py-2.5"
                    >
                      <dt className="mt-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        {kpi.label}
                      </dt>
                      <dd className="font-display text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
                        {kpi.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="space-y-2 border-t border-slate-100 dark:border-white/8 pt-4">
                <h3 className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider font-mono">
                  Guess distribution
                </h3>
                <div className="space-y-1.5">
                  {([1, 2, 3] as const).map((guessNum) => {
                    const count = stats.distribution[guessNum - 1];
                    const isTodayWin = todayWinningBucket === guessNum;
                    const widthPct =
                      count > 0
                        ? Math.max(8, Math.round((count / maxDistribution) * 100))
                        : 0;
                    return (
                      <div key={guessNum} className="flex items-center gap-2.5 text-xs">
                        <span
                          className={`w-4 shrink-0 text-right font-mono font-bold tabular-nums ${
                            isTodayWin
                              ? "text-emerald-700 dark:text-[#81b29a]"
                              : "text-slate-600 dark:text-slate-400"
                          }`}
                        >
                          {guessNum}
                        </span>
                        <div className="h-6 flex-1 overflow-hidden rounded-md bg-slate-100 dark:bg-slate-800">
                          {count > 0 && (
                            <div
                              className={`h-full rounded-md transition-[width] duration-500 ease-[var(--ease-ui)] ${
                                isTodayWin
                                  ? "bg-emerald-600 dark:bg-[#81b29a] dark:text-[#0e151d]"
                                  : todayWinningBucket !== null
                                    ? "bg-[#2a4d69]/75 dark:bg-slate-600 dark:text-slate-100"
                                    : "bg-[#2a4d69] dark:bg-slate-600 dark:text-slate-100"
                              }`}
                              style={{ width: `${widthPct}%` }}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <span
                          className={`w-7 shrink-0 text-right font-mono font-bold tabular-nums ${
                            isTodayWin
                              ? "text-emerald-700 dark:text-[#81b29a]"
                              : "text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {count}
                          <span className="sr-only">
                            {" "}
                            {count === 1 ? "win" : "wins"} in {guessNum}{" "}
                            {guessNum === 1 ? "guess" : "guesses"}
                            {isTodayWin ? " (today)" : ""}
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
