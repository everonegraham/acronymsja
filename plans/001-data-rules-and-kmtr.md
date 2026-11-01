# Plan 001: Make the test suite pass with correct data rules

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 0a3a05f..HEAD -- app/lib/acronyms.test.ts app/lib/acronyms.json app/components/Quiz.tsx`
> `app/lib/acronyms.json` changes often because new entries are added. New
> entries are fine. For any other change, compare the "Current state" excerpts
> against the live code; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: tests
- **Planned at**: commit `0a3a05f`, 2026-10-31

## Why this matters

`npm test` has failed since 2026-06-20 because a test forbids repeated acronyms,
yet `JCC` legitimately stands for two different organisations. The owner has
decided to keep both entries, so the test is wrong, not the data. Separately, the
KMTR entry has `"established": "N/A"`, which breaks sorting by year and shows
"N/A" as a badge. A green test suite is also the prerequisite for CI (plan 002).

## Current state

- `app/lib/acronyms.json` — the directory data, an array of entries.
- `app/lib/acronyms.test.ts` — data integrity tests (Vitest), 5 tests, 1 failing.
- `app/components/Directory.tsx` — sorts by year. No change needed here.
- `app/components/Quiz.tsx` — multiple-choice game.

The test to replace, `app/lib/acronyms.test.ts:36-39`:

```ts
  it("has unique acronyms", () => {
    const acs = acronymsData.map((a) => a.acronym);
    expect(new Set(acs).size).toBe(acs.length);
  });
```

The two legitimate JCC entries have ids `jcc_private` (Jamaica Chamber of
Commerce) and `jcc_religious` (Jamaica Council of Churches). **Do not change or
remove either one.**

The bad value, `app/lib/acronyms.json:723-729`:

```json
    "id": "kmtr",
    "acronym": "KMTR",
    "category": "public",
    "fullName": "Kingston Metropolitan Transport Region",
    "description": "The geographical public transit and municipal routing boundary encompassing urban parishes.",
    "established": "N/A"
```

Why it breaks sorting, `app/components/Directory.tsx:235`:

```ts
const ya = a.established ? parseInt(a.established) : (sortBy === "est-asc" ? Infinity : -Infinity);
```

`"N/A"` is truthy, so `parseInt` returns `NaN`, and the comparison becomes `NaN`.
A missing `established` is already handled correctly: it sorts last, the card
hides the badge, and the detail popup shows "N/A". So the fix is to remove the
field from the data.

With two JCC entries, the quiz has one related risk, `app/components/Quiz.tsx:250-256`:

```ts
function lookalikeDistractors(target: Acronym, n: number): string[] {
  return shuffle(acronymsData.filter((a) => a.id !== target.id))
```

This fallback could offer the other JCC's real name as a "wrong" answer to "What
does JCC stand for?", though that answer would be correct.

Conventions: tests use Vitest with `describe`/`it` and pass the entry id as the
assertion message, as in `app/lib/acronyms.test.ts:19`. Match that.

## Commands you will need

| Purpose   | Command            | Expected on success |
|-----------|--------------------|---------------------|
| Install   | `npm ci`           | exit 0              |
| Tests     | `npm test`         | all pass            |
| Lint      | `npm run lint`     | exit 0              |
| Typecheck | `npx tsc --noEmit` | exit 0, no output   |

## Scope

**In scope** (the only files you should modify):
- `app/lib/acronyms.test.ts`
- `app/lib/acronyms.json` (only the KMTR `established` line)
- `app/components/Quiz.tsx` (only the filter in `lookalikeDistractors`)

**Out of scope** (do NOT touch, even though they look related):
- The JCC entries — both are correct and stay as they are.
- `app/components/Directory.tsx` — its sort is correct once the data is valid.
- The ids `jcc_private` and `jcc_religious` — shared links use them.

## Git workflow

- Branch: `advisor/001-data-rules-and-kmtr`
- Commit per logical unit. The repo uses plain descriptive sentences, for example
  `Add new acronym ITA to acronyms.json: include full name, description, and established date`.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Replace the uniqueness test and add a year test

In `app/lib/acronyms.test.ts`, replace the `has unique acronyms` test (lines 36-39)
with these two tests:

```ts
  it("repeats an acronym only for a different organisation", () => {
    const keys = acronymsData.map((a) => `${a.acronym}|${a.fullName}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("established, when present, is a four-digit year", () => {
    for (const entry of acronymsData) {
      if (entry.established === undefined) continue;
      expect(entry.established, `${entry.id}.established`).toMatch(/^\d{4}$/);
    }
  });
```

**Verify**: `npm test` → exactly 1 failure, in `established, when present, is a
four-digit year`, with the message naming `kmtr.established`. The "repeats an
acronym" test passes.

### Step 2: Remove KMTR's invalid year

In `app/lib/acronyms.json`, in the entry with `"id": "kmtr"`, delete the line
`"established": "N/A"` and remove the trailing comma from the `description` line
above it so the JSON stays valid.

**Verify**: `npm test` → 6 tests pass, 0 fail.

### Step 3: Stop the quiz offering the other JCC as a wrong answer

In `app/components/Quiz.tsx`, inside `lookalikeDistractors`, change:

```ts
shuffle(acronymsData.filter((a) => a.id !== target.id))
```

to:

```ts
shuffle(acronymsData.filter((a) => a.acronym !== target.acronym))
```

This also excludes the target itself, since it shares its own acronym.

**Verify**: `grep -n 'a.acronym !== target.acronym' app/components/Quiz.tsx` → 1
match. `npx tsc --noEmit` → exit 0.

### Step 4: Run all checks

**Verify**: `npm test && npm run lint && npx tsc --noEmit` → exit 0.

## Test plan

- Replace 1 test and add 1 in `app/lib/acronyms.test.ts`, as in Step 1.
- `lookalikeDistractors` isn't exported, so it has no direct test. Step 3 is
  checked with grep and the typecheck.
- Verification: `npm test` → 6 tests pass.

## Done criteria

- [ ] `npm test` exits 0 with 6 passing tests
- [ ] `npm run lint` exits 0
- [ ] `npx tsc --noEmit` exits 0
- [ ] `grep -c '"N/A"' app/lib/acronyms.json` prints `0`
- [ ] `grep -c '"acronym": "JCC"' app/lib/acronyms.json` prints `2`
- [ ] `git status` shows changes only in the 3 in-scope files and `plans/README.md`
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- Another entry fails the four-digit year test in Step 1. Its real year is a fact
  you can't verify, so report it rather than guessing.
- `"repeats an acronym"` fails, which means an entry was truly duplicated.
- `Directory.tsx:235` no longer treats a missing year as "sort last".
- Removing `established` from KMTR causes a type or test failure.

## Maintenance notes

- New entries must use a four-digit year or leave `established` out. The test now
  enforces this, so "N/A" can't return.
- A repeated acronym is allowed. The Daily Puzzle accepts the acronym text, so
  either JCC works as an answer there.
- Deferred: showing "this acronym also means…" in the detail popup.
