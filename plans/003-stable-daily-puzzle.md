# Plan 003: Give the Daily Puzzle one stable answer per day for everyone

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 0a3a05f..HEAD -- app/components/Daily.tsx`
> If that file changed since this plan was written, compare the "Current state"
> excerpts against the live code; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/001-data-rules-and-kmtr.md
- **Category**: bug
- **Planned at**: commit `0a3a05f`, 2026-10-31

## Why this matters

The Daily Puzzle promises one puzzle a day, "the same for everyone". Three things
break that today, measured against the real data at the planned commit:

1. **Adding an entry changes the answer.** The pick is `hash % POOL.length`, and
   adding one entry changed the answer on 365 of 365 dates checked. The owner adds
   entries often. Saved progress is keyed only by date, so a player who already won
   then sees "Solved in 2 guesses" next to an answer they never played.
2. **The order is predictable.** On 242 of 364 consecutive day pairs, tomorrow's
   answer is simply the next entry in the JSON file.
3. **The date is the visitor's local date.** Visitors abroad can get a different
   puzzle from visitors in Jamaica around midnight.

Also, the clues for BOJ, IC and AAJ contain their own answer.

## Current state

- `app/components/Daily.tsx` — the game, a client component. All logic is inline
  and untested.
- `app/lib/acronyms.ts` — exports `acronymsData` and the `Acronym` type.
- `vitest.config.ts` — tests match `app/**/*.test.ts`.

`app/components/Daily.tsx:16-34`:

```ts
const MAX_GUESSES = 3;

// Joke / fabricated entries (category "other") never appear as a daily answer.
const POOL = acronymsData.filter((a) => a.category !== "other");

// Calendar-day key in the visitor's local time, e.g. "2026-6-23". Everyone in the
// same day gets the same puzzle.
function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

// Small deterministic string hash → the day's pick is stable for a given date.
function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}
```

`app/components/Daily.tsx:44-47`:

```ts
interface SavedState {
  guesses: string[];
  status: Status;
}
```

`app/components/Daily.tsx:59-81`:

```ts
  useEffect(() => {
    const key = dayKey(new Date());
    const pick = POOL[hashString(key) % POOL.length];
    const lsKey = `acronyms-daily-${key}`;
    let saved: SavedState | null = null;
    try {
      const raw = localStorage.getItem(lsKey);
      if (raw) saved = JSON.parse(raw) as SavedState;
    } catch {
      /* ignore malformed storage */
    }
    // Date- and storage-derived state is only knowable on the client, so it must
    // be set here after mount — the static prerender has no date or localStorage.
    /* eslint-disable react-hooks/set-state-in-effect */
    setEntry(pick);
    setStorageKey(lsKey);
    if (saved) {
      setGuesses(saved.guesses ?? []);
      setStatus(saved.status ?? "playing");
    }
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
```

`app/components/Daily.tsx:111`:

```ts
    persist({ guesses: nextGuesses, status: nextStatus });
```

`app/components/Daily.tsx:232`:

```tsx
            Come back tomorrow for a new puzzle
```

Conventions: comments explain why, and pure helpers live in `app/lib/`. Tests sit
beside the code, as in `app/lib/acronyms.test.ts`. The repo has an `AGENTS.md`
saying to read `node_modules/next/dist/docs/` before Next-specific work. This plan
adds no Next-specific code.

### Design, and why

Each 60-day cycle assigns a slot per day. A slot picks the highest-scoring entry
not yet used in that cycle, and a score depends only on cycle, slot and entry id.
That gives no repeats within a cycle and no dependence on file order. Simulated on
the real data, adding one entry changed about 5 of 365 days (about 1.4%), compared
with all of them today. The rare remaining case is handled by saving the answer's
id with the player's progress, so a player who has started keeps their puzzle.

## Commands you will need

| Purpose   | Command                 | Expected on success |
|-----------|-------------------------|---------------------|
| Install   | `npm ci`                | exit 0              |
| Tests     | `npm test`              | all pass            |
| Lint      | `npm run lint`          | exit 0              |
| Typecheck | `npx tsc --noEmit`      | exit 0, no output   |
| Build     | `npm run build`         | exit 0              |

## Scope

**In scope** (the only files you should modify or create):
- `app/lib/daily.ts` (create)
- `app/lib/daily.test.ts` (create)
- `app/components/Daily.tsx`

**Out of scope** (do NOT touch, even though they look related):
- `app/components/Quiz.tsx` and `app/components/Guess.tsx` — they have their own
  logic, and shuffle per session rather than per date.
- `app/lib/acronyms.json` — don't reword the BOJ, IC or AAJ descriptions. Excluding
  them from the pool is automatic and also covers future entries.
- Share buttons and streaks — that's plan 007.
- Migrating old saved progress (see Step 3's note).

## Git workflow

- Branch: `advisor/003-stable-daily-puzzle`
- The repo uses plain descriptive sentences for commit messages.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Create the schedule module

Create `app/lib/daily.ts` with exactly this content:

```ts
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
```

**Verify**: `npx tsc --noEmit` → exit 0.

### Step 2: Add the tests

Create `app/lib/daily.test.ts` with exactly this content:

```ts
import { describe, it, expect } from "vitest";
import { acronymsData, type Acronym } from "./acronyms";
import {
  CYCLE_DAYS,
  dayKeyFromNumber,
  dayNumber,
  getDailyPool,
  jamaicaDayKey,
  pickDailyEntry,
} from "./daily";

const pool = getDailyPool(acronymsData);
const START = dayNumber("2026-11-01");

const fake = (id: string): Acronym => ({
  id,
  acronym: id.toUpperCase(),
  category: "public",
  fullName: `Full name of ${id}`,
  description: "A body that does something useful.",
});

describe("jamaicaDayKey", () => {
  it("rolls over at midnight Jamaica time (05:00 UTC), not UTC or local time", () => {
    expect(jamaicaDayKey(new Date("2026-11-01T04:59:00Z"))).toBe("2026-10-31");
    expect(jamaicaDayKey(new Date("2026-11-01T05:00:00Z"))).toBe("2026-11-01");
  });
});

describe("dayKeyFromNumber", () => {
  it("is the inverse of dayNumber", () => {
    expect(dayKeyFromNumber(dayNumber("2026-03-01"))).toBe("2026-03-01");
  });
});

describe("getDailyPool", () => {
  it("excludes satirical entries", () => {
    expect(pool.some((a) => a.category === "other")).toBe(false);
  });

  it("excludes entries whose clue gives away the answer", () => {
    const ids = pool.map((a) => a.acronym);
    expect(ids).not.toContain("BOJ");
    expect(ids).not.toContain("IC");
    expect(ids).not.toContain("AAJ");
  });

  it("does not treat an ordinary lowercase word as the acronym", () => {
    const entry = { ...fake("path"), acronym: "PATH", description: "A path out of poverty." };
    expect(getDailyPool([entry])).toHaveLength(1);
  });
});

describe("pickDailyEntry", () => {
  it("returns the same answer for the same day", () => {
    expect(pickDailyEntry("2026-11-05", pool).id).toBe(pickDailyEntry("2026-11-05", pool).id);
  });

  it("gives the same answer regardless of pool order", () => {
    const reversed = [...pool].reverse();
    expect(pickDailyEntry("2026-11-05", reversed).id).toBe(pickDailyEntry("2026-11-05", pool).id);
  });

  it("never repeats an entry inside a cycle", () => {
    const first = Math.ceil(START / CYCLE_DAYS) * CYCLE_DAYS;
    const ids = Array.from({ length: CYCLE_DAYS }, (_, i) =>
      pickDailyEntry(dayKeyFromNumber(first + i), pool).id,
    );
    expect(new Set(ids).size).toBe(CYCLE_DAYS);
  });

  it("keeps almost every answer when an entry is added", () => {
    const grown = [...pool, fake("zz_test_entry")];
    let changed = 0;
    for (let i = 0; i < 365; i++) {
      const key = dayKeyFromNumber(START + i);
      if (pickDailyEntry(key, pool).id !== pickDailyEntry(key, grown).id) changed++;
    }
    expect(changed).toBeLessThanOrEqual(20);
  });

  it("does not walk through the data file in order", () => {
    const index = new Map(pool.map((a, i) => [a.id, i]));
    let sequential = 0;
    for (let i = 1; i < 365; i++) {
      const today = index.get(pickDailyEntry(dayKeyFromNumber(START + i), pool).id)!;
      const yesterday = index.get(pickDailyEntry(dayKeyFromNumber(START + i - 1), pool).id)!;
      if (today - yesterday === 1) sequential++;
    }
    expect(sequential).toBeLessThanOrEqual(15);
  });

  it("still returns an answer when the pool is smaller than a cycle", () => {
    const tiny = [fake("aaa"), fake("bbb")];
    for (let i = 0; i < CYCLE_DAYS; i++) {
      expect(["aaa", "bbb"]).toContain(pickDailyEntry(dayKeyFromNumber(START + i), tiny).id);
    }
  });

  it("throws on an empty pool", () => {
    expect(() => pickDailyEntry("2026-11-05", [])).toThrow("Daily pool is empty");
  });

  it("has a real pool larger than one cycle", () => {
    expect(pool.length).toBeGreaterThan(CYCLE_DAYS);
  });
});
```

**Verify**: `npm test` → all pass, with 13 tests in `app/lib/daily.test.ts`.

### Step 3: Use the module in the game

Edit `app/components/Daily.tsx`:

1. Below the existing imports from `../lib/acronyms`, add:

   ```ts
   import { getDailyPool, jamaicaDayKey, pickDailyEntry } from "../lib/daily";
   ```

2. Replace lines 18-34 (the `POOL` constant, `dayKey`, and `hashString`) with:

   ```ts
   const POOL = getDailyPool(acronymsData);
   ```

   Keep `MAX_GUESSES`, and keep the `normalize` function that follows.

3. Change `SavedState` to record which entry was being played:

   ```ts
   interface SavedState {
     entryId: string;
     guesses: string[];
     status: Status;
   }
   ```

4. Replace the first part of the effect, from `const key = dayKey(new Date());`
   through the end of the `if (saved)` block, so the effect reads:

   ```ts
   useEffect(() => {
     const key = jamaicaDayKey(new Date());
     const lsKey = `acronyms-daily-v2-${key}`;
     let saved: SavedState | null = null;
     try {
       const raw = localStorage.getItem(lsKey);
       if (raw) saved = JSON.parse(raw) as SavedState;
     } catch {
       /* ignore malformed storage */
     }
     // A player who has started keeps their puzzle, even if a data update would now
     // pick a different answer for today. Progress for a removed entry is dropped.
     const started = saved ? POOL.find((a) => a.id === saved?.entryId) : undefined;
     // Date- and storage-derived state is only knowable on the client, so it must
     // be set here after mount — the static prerender has no date or localStorage.
     /* eslint-disable react-hooks/set-state-in-effect */
     setEntry(started ?? pickDailyEntry(key, POOL));
     setStorageKey(lsKey);
     if (saved && started) {
       setGuesses(saved.guesses ?? []);
       setStatus(saved.status ?? "playing");
     }
     setReady(true);
     /* eslint-enable react-hooks/set-state-in-effect */
   }, []);
   ```

5. Change the `persist` call in `submitGuess` (line 111) to:

   ```ts
   persist({ entryId: entry.id, guesses: nextGuesses, status: nextStatus });
   ```

6. Change the text on line 232 to:

   ```tsx
   New puzzle at midnight Jamaica time
   ```

Note: the `-v2-` storage key means a player who already finished on release day can
play once more. That is accepted, because old saves don't record which answer they
belong to.

**Verify**: `grep -nE 'hashString|getMonth|dayKey\(new Date' app/components/Daily.tsx`
→ no matches. `npx tsc --noEmit && npm run lint` → exit 0.

### Step 4: Run all checks

**Verify**: `npm test && npm run lint && npx tsc --noEmit && npm run build` → exit 0,
and the build output lists `/games/daily`.

## Test plan

- 13 new tests in `app/lib/daily.test.ts`, as listed in Step 2. They cover the
  Jamaica date rollover, pool exclusions, determinism, no repeats within a cycle,
  stability when an entry is added, and small or empty pools.
- Modelled on `app/lib/acronyms.test.ts`.
- Saving and restoring progress in the component isn't unit tested because the repo
  has no component test setup. A reviewer should check it by hand (see below).

## Done criteria

- [ ] `npm test` exits 0, including 13 tests in `app/lib/daily.test.ts`
- [ ] `npm run lint`, `npx tsc --noEmit` and `npm run build` exit 0
- [ ] `grep -c 'acronyms-daily-v2-' app/components/Daily.tsx` prints `1`
- [ ] `grep -c 'entryId: entry.id' app/components/Daily.tsx` prints `1`
- [ ] `grep -cE 'hashString|getMonth' app/components/Daily.tsx` prints `0`
- [ ] `git status` shows only the 3 in-scope files and `plans/README.md` changed
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The pool has 60 entries or fewer. `CYCLE_DAYS` then no longer guarantees "no
  repeats". Don't lower it or remove the test without asking.
- The stability test or the file-order test fails. These were checked against the
  real data at the planned commit, so a failure means something has changed.
- `Daily.tsx` no longer matches the excerpts above.
- A step appears to require changing `Quiz.tsx`, `Guess.tsx` or `acronyms.json`.

## Maintenance notes

- **Do not change `CYCLE_DAYS`, the hash, or the score string** without expecting
  every future answer to change. Doing so on a live day gives people different
  answers before and after the release.
- Deploying this changes today's answer once.
- Answers can repeat across a cycle boundary, at a minimum gap of 2 days in
  simulation. This is rare and accepted.
- A reviewer should check by hand: play a guess at `/games/daily`, reload, and
  confirm the guess is still there.
- Plan 007 builds on `dayNumber`, `dayKeyFromNumber` and the `v2` storage key.
