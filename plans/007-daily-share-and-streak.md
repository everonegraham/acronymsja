# Plan 007: Let Daily Puzzle players share results and see their streak

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git log --oneline 0a3a05f..HEAD -- app/lib/daily.ts app/components/Daily.tsx`
> Plan 003 is expected to have changed these. Compare the "Current state" section
> with the live code; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/003-stable-daily-puzzle.md
- **Category**: direction
- **Planned at**: commit `0a3a05f`, 2026-10-31

## Why this matters

The Daily Puzzle is the site's reason to come back, but it ends at a dead stop with a
message to return tomorrow. A spoiler-free result that people can post to WhatsApp is
the cheapest way for the site to spread, and a streak gives players a reason to
return. Results are already saved per day in the browser, so neither feature needs a
backend. Sharing depends on plan 003: a shared result only makes sense if everyone
has the same puzzle.

## Current state

After plan 003:

- `app/lib/daily.ts` — exports `CYCLE_DAYS`, `jamaicaDayKey`, `dayNumber`,
  `dayKeyFromNumber`, `getDailyPool` and `pickDailyEntry`.
- `app/components/Daily.tsx` — the game. It saves to
  `localStorage` under `acronyms-daily-v2-<YYYY-MM-DD>` as
  `{ entryId, guesses, status }`.
- `app/lib/site.ts` — `siteConfig.url` is the site's base URL with no trailing slash.

In `Daily.tsx`, the state starts:

```ts
  const [entry, setEntry] = useState<Acronym | null>(null);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [status, setStatus] = useState<Status>("playing");
  const [input, setInput] = useState("");
  const [ready, setReady] = useState(false);
  const [storageKey, setStorageKey] = useState("");
```

The finished screen, with its message as changed by plan 003:

```tsx
        <div className="rounded-xl border border-[#e0e0e0] bg-slate-50/60 p-6 text-center space-y-2">
          {status === "won" ? (
            <p className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-600">
              <Check className="h-4 w-4" /> Solved in {guesses.length}{" "}
              {guesses.length === 1 ? "guess" : "guesses"}!
            </p>
          ) : (
            <p className="inline-flex items-center gap-1.5 text-sm font-bold text-red-500">
              <X className="h-4 w-4" /> Out of guesses
            </p>
          )}
          <p className="text-2xl font-black font-display tracking-tight text-slate-900">
            {entry.acronym}
          </p>
          <p className="text-sm font-bold text-slate-700 text-balance">{entry.fullName}</p>
          <p className="flex items-center justify-center gap-1.5 pt-2 text-xs text-slate-400 font-mono">
            <Lock className="h-3 w-3" />
            New puzzle at midnight Jamaica time
          </p>
        </div>
```

Secondary-button styling to reuse, from `app/components/About.tsx:66`:
`rounded-lg border border-slate-200 hover:border-[#adc2d2]/60 hover:bg-slate-50 text-slate-600 font-bold text-xs px-6 py-2.5 transition duration-150 active:scale-[0.96]`

## Commands you will need

| Purpose   | Command            | Expected on success |
|-----------|--------------------|---------------------|
| Install   | `npm ci`           | exit 0              |
| Tests     | `npm test`         | all pass            |
| Lint      | `npm run lint`     | exit 0              |
| Typecheck | `npx tsc --noEmit` | exit 0, no output   |
| Build     | `npm run build`    | exit 0              |

## Scope

**In scope** (the only files you should modify or create):
- `app/lib/daily.ts`
- `app/lib/daily-share.test.ts` (create)
- `app/components/Daily.tsx`

**Out of scope** (do NOT touch, even though they look related):
- The scheduling functions already in `app/lib/daily.ts`. Changing them changes every
  future answer.
- `app/components/Quiz.tsx` and `Guess.tsx` — no sharing there for now.
- Share images and leaderboards.
- Any backend, or any new dependency.

## Git workflow

- Branch: `advisor/007-daily-share-and-streak`
- The repo uses plain descriptive sentences for commit messages.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Confirm plan 003 has landed

**Verify**: `grep -c 'export function pickDailyEntry' app/lib/daily.ts` → prints `1`,
and `grep -c 'acronyms-daily-v2-' app/components/Daily.tsx` → prints `1`. If not, STOP.

### Step 2: Add the helpers

Append to `app/lib/daily.ts`:

```ts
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
```

**Verify**: `npx tsc --noEmit` → exit 0.

### Step 3: Add the tests

Create `app/lib/daily-share.test.ts` with exactly this content:

```ts
import { describe, it, expect } from "vitest";
import { buildShareText, computeStreak, type DailyStatus } from "./daily";

describe("buildShareText", () => {
  const base = { dayKey: "2026-11-05", maxGuesses: 3, url: "https://acronymsja.com" };

  it("shows wrong guesses then the winning guess", () => {
    expect(buildShareText({ ...base, won: true, guessCount: 2 })).toBe(
      "Acronyms JA Daily · 5 Nov 2026\n\u{1F7E5}\u{1F7E9} 2/3\nhttps://acronymsja.com/games/daily",
    );
  });

  it("shows a first-guess win", () => {
    expect(buildShareText({ ...base, won: true, guessCount: 1 })).toContain("\n\u{1F7E9} 1/3\n");
  });

  it("shows a loss", () => {
    expect(buildShareText({ ...base, won: false, guessCount: 3 })).toContain(
      "\n\u{1F7E5}\u{1F7E5}\u{1F7E5} X/3\n",
    );
  });
});

describe("computeStreak", () => {
  const history = (days: Record<string, DailyStatus>) => (key: string) => days[key] ?? null;

  it("counts consecutive wins ending today", () => {
    expect(
      computeStreak(
        "2026-11-03",
        history({ "2026-11-03": "won", "2026-11-02": "won", "2026-11-01": "won" }),
      ),
    ).toBe(3);
  });

  it("stops at a gap", () => {
    expect(
      computeStreak("2026-11-03", history({ "2026-11-03": "won", "2026-11-01": "won" })),
    ).toBe(1);
  });

  it("is zero after a loss today", () => {
    expect(
      computeStreak("2026-11-03", history({ "2026-11-03": "lost", "2026-11-02": "won" })),
    ).toBe(0);
  });

  it("keeps yesterday's streak while today is unfinished", () => {
    expect(
      computeStreak("2026-11-03", history({ "2026-11-03": "playing", "2026-11-02": "won" })),
    ).toBe(1);
    expect(computeStreak("2026-11-03", history({ "2026-11-02": "won" }))).toBe(1);
  });

  it("crosses month boundaries", () => {
    expect(
      computeStreak("2026-11-01", history({ "2026-11-01": "won", "2026-10-31": "won" })),
    ).toBe(2);
  });
});
```

**Verify**: `npm test` → all pass, with 8 tests in `app/lib/daily-share.test.ts`.

### Step 4: Add the UI

Edit `app/components/Daily.tsx`:

1. Add `Share2` to the `lucide-react` import. Extend the `../lib/daily` import with
   `buildShareText`, `computeStreak` and `type DailyStatus`. Add:

   ```ts
   import { siteConfig } from "../lib/site";
   ```

2. Replace the local `type Status = "playing" | "won" | "lost";` with:

   ```ts
   type Status = DailyStatus;
   ```

3. Below the `SavedState` interface, add:

   ```ts
   // Read one day's saved result. Returns null when storage is blocked or malformed.
   function readSavedStatus(dayKey: string): DailyStatus | null {
     try {
       const raw = localStorage.getItem(`acronyms-daily-v2-${dayKey}`);
       return raw ? ((JSON.parse(raw) as SavedState).status ?? null) : null;
     } catch {
       return null;
     }
   }
   ```

4. Add state next to the other `useState` calls:

   ```ts
   const [today, setToday] = useState("");
   const [shareState, setShareState] = useState<"idle" | "copied" | "failed">("idle");
   ```

5. In the mount effect, next to `setStorageKey(lsKey);`, add `setToday(key);`.

6. Above the loading-placeholder `if`, add:

   ```ts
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
         return;
       }
       await navigator.clipboard.writeText(text);
       setShareState("copied");
     } catch (err) {
       if (err instanceof DOMException && err.name === "AbortError") return;
       setShareState("failed");
     }
     setTimeout(() => setShareState("idle"), 2500);
   };
   ```

7. After `const remaining = MAX_GUESSES - guesses.length;`, add:

   ```ts
   const streak = status === "won" ? computeStreak(today, readSavedStatus) : 0;
   ```

8. In the finished screen, directly above the paragraph holding the `Lock` icon, add:

   ```tsx
   {streak >= 2 && (
     <p className="pt-1 text-xs font-bold text-[#2a4d69] tabular-nums">
       {streak}-day streak
     </p>
   )}
   <div className="pt-2">
     <button
       onClick={handleShare}
       className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 hover:border-[#adc2d2]/60 hover:bg-slate-50 text-slate-600 font-bold text-xs px-6 py-2.5 transition duration-150 active:scale-[0.96]"
       id="daily-share-btn"
     >
       <Share2 className="h-3.5 w-3.5" />
       {shareState === "copied"
         ? "Copied"
         : shareState === "failed"
           ? "Couldn't share. Try again"
           : "Share result"}
     </button>
   </div>
   ```

**Verify**: `npx tsc --noEmit && npm run lint` → exit 0.

### Step 5: Run all checks

**Verify**: `npm test && npm run lint && npx tsc --noEmit && npm run build` → exit 0.

## Test plan

- 8 new tests in `app/lib/daily-share.test.ts`, as in Step 3. They cover win and loss
  text, streak counting, gaps, losses, unfinished days and month boundaries.
- The share text takes no entry, so it can't contain the answer.
- The button isn't unit tested because the repo has no component test setup. See the
  manual check below.

## Done criteria

- [ ] `npm test` exits 0, including 8 tests in `app/lib/daily-share.test.ts`
- [ ] `npm run lint`, `npx tsc --noEmit` and `npm run build` exit 0
- [ ] `grep -c 'daily-share-btn' app/components/Daily.tsx` prints `1`
- [ ] `grep -c 'computeStreak(today, readSavedStatus)' app/components/Daily.tsx` prints `1`
- [ ] `git status` shows only the 3 in-scope files and `plans/README.md` changed
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- Plan 003 hasn't landed.
- Lint rejects reading `localStorage` during render. Report the rule rather than
  disabling it.
- `Share2` isn't exported by `lucide-react`.
- The tests fail for a date near a month boundary. The dates are UTC-based by design,
  so report it rather than adjusting them.

## Maintenance notes

- A reviewer should check by hand: finish today's puzzle on desktop, click "Share
  result", and paste to see the 3-line text with no answer in it. Then try it on a
  phone and confirm the share sheet opens. Temporarily add a won result for yesterday
  in `localStorage` to see the streak appear.
- Streaks start from this feature's release, because older saves used a different key.
- Streaks live in one browser, so clearing data or changing phone resets them. Fixing
  that needs accounts, which isn't justified yet.
- If `MAX_GUESSES` changes, old shared results keep their old score, which is fine.
- The Daily Puzzle is hard by design, so few wins may mean few shares. If so, consider
  a gentler hint before anything more elaborate.
