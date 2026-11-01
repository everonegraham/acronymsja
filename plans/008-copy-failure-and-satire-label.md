# Plan 008: Report failed link copies, and label satire as satire

> **Executor instructions**: Follow this plan step by step. Run every verification
> command and confirm the expected result before moving on. If a STOP condition
> occurs, stop and report. When done, update this plan's row in `plans/README.md`,
> unless a reviewer dispatched you and told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat cdf454a..HEAD -- app/components/Directory.tsx app/components/Quiz.tsx app/components/Guess.tsx app/lib/acronyms.ts app/lib/acronyms.test.ts`
> Any output means the code moved. Compare the excerpts below; on a mismatch, STOP.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans/007-daily-share-and-streak.md (builds on its branch)
- **Category**: bug
- **Planned at**: commit `cdf454a`, 2026-11-01

## Why this matters

The directory says "Link copied" even when copying failed, which can happen in the
in-app browsers people use from WhatsApp or Facebook. Separately, the site holds two
deliberately satirical entries, IRIE and CANDO. They carry an "Other" badge that
doesn't say they're jokes, and the Quiz and Guess games can ask about them even
though the Daily Puzzle excludes them. A reference site should never present a joke
as fact.

## Current state

`app/components/Directory.tsx:92`: `const [toastMessage, setToastMessage] = useState<string | null>(null);`

`app/components/Directory.tsx:187-199`:

```ts
  // Copy text to clipboard indicator helper
  const handleCopyText = (id: string, text: string, e: React.MouseEvent, toastMsg?: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text);
    if (toastMsg) {
       setToastMessage(toastMsg);
       setTimeout(() => setToastMessage(null), 3000);
    }
    setCopiedStates(prev => ({ ...prev, [id]: true }));
    setTimeout(() => {
      setCopiedStates(prev => ({ ...prev, [id]: false }));
    }, 1800);
  };
```

`app/components/Directory.tsx:671-677`:

```tsx
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-6 py-3 rounded-full shadow-lg text-sm font-medium flex items-center gap-2 animate-fade-in-up">
          <Check className="h-4 w-4 text-emerald-400" />
          {toastMessage}
        </div>
      )}
```

`AlertCircle` is already imported in that file.

`app/lib/acronyms.ts:25`: `other: { label: "Other", badge: "bg-slate-100 text-slate-600 ring-slate-500/20" },`
and line 30: `export const acronymsData: Acronym[] = rawAcronymsData as Acronym[];`

`acronymsData` is used in the games at `Guess.tsx:4,65` and `Quiz.tsx:4,77,100,107,251,308`.

Owner decision: the data value stays `"other"`. Only the displayed label changes.

## Commands

| Purpose   | Command            | Expected |
|-----------|--------------------|----------|
| Install   | `npm ci`           | exit 0   |
| Tests     | `npm test`         | all pass |
| Lint      | `npm run lint`     | exit 0   |
| Typecheck | `npx tsc --noEmit` | exit 0   |
| Build     | `npm run build`    | exit 0   |

## Scope

**In scope**: `app/components/Directory.tsx`, `app/components/Quiz.tsx`,
`app/components/Guess.tsx`, `app/lib/acronyms.ts`, `app/lib/acronyms.test.ts`.

**Out of scope**: `app/lib/acronyms.json` (entries stay, and `category` stays
`"other"`); `app/components/Daily.tsx` and `app/lib/daily.ts` (already exclude them);
`.github/ISSUE_TEMPLATE/new-acronym.yml`; the chip id `category-chip-other`.

## Git workflow

Branch `advisor/008-copy-failure-and-satire-label`. Plain descriptive commit messages.
Do not push or open a PR.

## Steps

### Step 1: Label satire and add a factual list

In `app/lib/acronyms.ts`, change the `other` label to `"Satire"`, and append:

```ts
// Real entries only. Games must not quiz people on satirical entries as if they were fact.
export const factualAcronyms: Acronym[] = acronymsData.filter((a) => a.category !== "other");
```

In `app/lib/acronyms.test.ts`, add `factualAcronyms` to the import from `./acronyms`,
then add these inside the existing `describe`:

```ts
  it("labels satirical entries as satire", () => {
    expect(CATEGORY_META.other.label).toBe("Satire");
  });

  it("leaves satirical entries out of the factual list", () => {
    const names = factualAcronyms.map((a) => a.acronym);
    expect(names).not.toContain("IRIE");
    expect(names).not.toContain("CANDO");
    expect(factualAcronyms.length).toBe(
      acronymsData.filter((a) => a.category !== "other").length,
    );
    expect(factualAcronyms.length).toBeGreaterThan(0);
  });
```

**Verify**: `npm test` → 43 tests pass.

### Step 2: Use it in the games

In `app/components/Guess.tsx` and `app/components/Quiz.tsx`, change the import to
`import { factualAcronyms } from "../lib/acronyms";` and replace every other use of
`acronymsData` in those two files with `factualAcronyms`.

**Verify**: `grep -c acronymsData app/components/Quiz.tsx` prints `0`, and the same for
`Guess.tsx`. `npx tsc --noEmit` exits 0.

### Step 3: Report copy failures

In `app/components/Directory.tsx`:

1. Replace line 92 with:

   ```ts
   const [toast, setToast] = useState<{ message: string; ok: boolean } | null>(null);
   const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
   ```

2. Replace the `handleCopyText` block shown above with:

   ```ts
   // Show one message at a time, restarting the timer so an older message can't
   // clear a newer one.
   const showToast = (message: string, ok: boolean) => {
     if (toastTimer.current) clearTimeout(toastTimer.current);
     setToast({ message, ok });
     toastTimer.current = setTimeout(() => setToast(null), 3000);
   };

   // Copy text to the clipboard. Only report success once the browser confirms it:
   // some in-app browsers refuse clipboard access or don't provide it at all.
   const handleCopyText = async (id: string, text: string, e: React.MouseEvent, toastMsg?: string) => {
     e.stopPropagation();
     try {
       await navigator.clipboard.writeText(text);
     } catch {
       showToast("Couldn't copy the link", false);
       return;
     }
     if (toastMsg) showToast(toastMsg, true);
     setCopiedStates(prev => ({ ...prev, [id]: true }));
     setTimeout(() => {
       setCopiedStates(prev => ({ ...prev, [id]: false }));
     }, 1800);
   };
   ```

3. Replace the toast block shown above with:

   ```tsx
   {/* Toast Notification */}
   {toast && (
     <div
       role="status"
       className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-6 py-3 rounded-full shadow-lg text-sm font-medium flex items-center gap-2 animate-fade-in-up"
     >
       {toast.ok ? (
         <Check className="h-4 w-4 text-emerald-400" />
       ) : (
         <AlertCircle className="h-4 w-4 text-amber-400" />
       )}
       {toast.message}
     </div>
   )}
   ```

**Verify**: `grep -c 'toastMessage' app/components/Directory.tsx` prints `0`.
`npx tsc --noEmit` and `npm run lint` exit 0.

### Step 4: Run all checks

**Verify**: `npm test`, `npm run lint`, `npx tsc --noEmit` and `npm run build` all exit 0.

## Test plan

2 new tests in `app/lib/acronyms.test.ts`. The toast has no unit test because the repo
has no component test setup, so the reviewer checks it in a browser.

## Done criteria

- [ ] `npm test` exits 0 with 43 passing tests
- [ ] lint, typecheck and build exit 0
- [ ] `grep -c acronymsData` prints `0` for `Quiz.tsx` and `Guess.tsx`
- [ ] `grep -c toastMessage app/components/Directory.tsx` prints `0`
- [ ] `grep -c '"other": \|"category": "other"' app/lib/acronyms.json` is unchanged at `2`
- [ ] The diff against the base branch lists only the 5 in-scope files

## STOP conditions

- The excerpts don't match the code.
- Replacing `acronymsData` in the Quiz breaks a build or changes behaviour other than
  excluding satire.
- Lint rejects the async handler or the ref.

## Maintenance notes

- New satirical entries use `category: "other"`, and everything else follows.
- Quiz distractors no longer draw on words from satirical names, which is intended.
