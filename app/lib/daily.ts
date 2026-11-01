import type { Acronym } from "./acronyms";

// Days in one no-repeat cycle. Must stay below the pool size to guarantee that an
// entry never repeats inside a cycle (the pool has 100+ entries).
export const CYCLE_DAYS = 60;

// Today's date in Jamaica as "YYYY-MM-DD". Jamaica has no daylight saving, so the
// puzzle rolls over at 05:00 UTC all year, and everyone worldwide shares one puzzle.
export function jamaicaDayKey(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Jamaica",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

// "YYYY-MM-DD" -> whole days since 1970-01-01.
export function dayNumber(dayKey: string): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

// Whole days since 1970-01-01 -> "YYYY-MM-DD".
export function dayKeyFromNumber(n: number): string {
  return new Date(n * 86_400_000).toISOString().slice(0, 10);
}

// FNV-1a with a final mix. Similar inputs ("3|7|nht", "3|8|nht") must produce
// unrelated scores, otherwise the schedule falls back into a visible order.
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return h >>> 0;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// True when the clue gives the answer away. The acronym check is case-sensitive so
// that PATH is not excluded by the ordinary word "path".
function clueSpoilsAnswer(a: Acronym): boolean {
  return (
    new RegExp(`\\b${escapeRegExp(a.acronym)}\\b`).test(a.description) ||
    a.description.toLowerCase().includes(a.fullName.toLowerCase())
  );
}

// Entries eligible to be the daily answer: no satirical entries (category "other")
// and no entries whose description reveals the answer.
export function getDailyPool(entries: Acronym[]): Acronym[] {
  return entries.filter((a) => a.category !== "other" && !clueSpoilsAnswer(a));
}

// The answer for a given day. Each slot in a cycle takes the highest-scoring entry
// not already used earlier in that cycle. Scores depend only on the cycle, the slot
// and the entry's id, never on list order or length, so adding an entry leaves
// almost every day's answer unchanged.
export function pickDailyEntry(dayKey: string, pool: Acronym[]): Acronym {
  if (pool.length === 0) throw new Error("Daily pool is empty");
  const n = dayNumber(dayKey);
  const cycle = Math.floor(n / CYCLE_DAYS);
  const slot = n % CYCLE_DAYS;
  const used = new Set<string>();
  let winner = pool[0];
  for (let i = 0; i <= slot; i++) {
    const available = pool.filter((a) => !used.has(a.id));
    const candidates = available.length > 0 ? available : pool;
    let best = candidates[0];
    let bestScore = -1;
    for (const a of candidates) {
      const score = hash(`${cycle}|${i}|${a.id}`);
      if (score > bestScore || (score === bestScore && a.id < best.id)) {
        best = a;
        bestScore = score;
      }
    }
    used.add(best.id);
    winner = best;
  }
  return winner;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Spoiler-free result for sharing. Takes no entry, so it cannot leak the answer.
export function buildShareText(input: {
  dayKey: string;
  won: boolean;
  guessCount: number;
  maxGuesses: number;
  url: string;
}): string {
  const { dayKey, won, guessCount, maxGuesses, url } = input;
  const [y, m, d] = dayKey.split("-").map(Number);
  const squares = won
    ? "\u{1F7E5}".repeat(guessCount - 1) + "\u{1F7E9}"
    : "\u{1F7E5}".repeat(maxGuesses);
  const score = won ? `${guessCount}/${maxGuesses}` : `X/${maxGuesses}`;
  return `Acronyms JA Daily · ${d} ${MONTHS[m - 1]} ${y}\n${squares} ${score}\n${url}/games/daily`;
}

export type DailyStatus = "playing" | "won" | "lost";

// Consecutive days won, ending today. If today is not finished yet the count ends
// yesterday, so an open puzzle doesn't break a streak.
export function computeStreak(
  todayKey: string,
  readStatus: (dayKey: string) => DailyStatus | null,
): number {
  let day = dayNumber(todayKey);
  const today = readStatus(todayKey);
  if (today === null || today === "playing") day -= 1;
  let streak = 0;
  while (streak < 3650 && readStatus(dayKeyFromNumber(day)) === "won") {
    streak += 1;
    day -= 1;
  }
  return streak;
}
