# Plan 006: Record searches that find nothing, so the owner knows what to add

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 0a3a05f..HEAD -- app/components/About.tsx`
> Plan 004 is expected to have changed `app/components/Directory.tsx`. If
> `About.tsx` changed, or the code below no longer matches, treat it as a STOP
> condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans/004-forgiving-search-and-propose-link.md
- **Category**: direction
- **Planned at**: commit `0a3a05f`, 2026-10-31

## Why this matters

The owner adds acronyms without knowing what visitors actually look for. Umami
analytics is already loaded on every page, but the site sends it no custom events.
A search with no results is the clearest signal of a gap, so sending those searches
to Umami gives the owner a to-add list. People can type anything into a search box,
so the logging skips likely personal details and the About page discloses it.

## Current state

- `app/layout.tsx:101-105` — loads Umami. It sets `window.umami` in the browser, and
  blockers or a missing config can leave it undefined.
- `app/lib/search.ts` — created by plan 004. Exports `queryTokens`, `matchTier` and
  `proposeUrlFor`.
- `app/lib/search.test.ts` — created by plan 004.
- `app/components/Directory.tsx` — after plan 004 it has `searchTerm`,
  `activeCategories` and `filteredAndSortedAcronyms`, and imports from `../lib/search`.
- `app/components/About.tsx:45-52` — the "How to use it" panel:

```tsx
      <div className="rounded-xl border border-[#adc2d2]/30 bg-slate-50/50 p-6 md:p-8 space-y-4">
        <h4 className="text-xs font-mono font-extrabold text-[#2a4d69] uppercase tracking-wider">How to use it</h4>
        <p className="text-xs text-slate-500 font-light max-w-2xl leading-relaxed text-pretty">
          Search by the acronym itself (e.g. NHT, HEART), the full expanded name, or any keyword
          from the description. Tap any result to see its full name, the year it was established,
          and a short overview of what the organization does.
        </p>
      </div>
```

Umami's browser API is `window.umami.track(eventName, data)`.

## Commands you will need

| Purpose   | Command            | Expected on success |
|-----------|--------------------|---------------------|
| Install   | `npm ci`           | exit 0              |
| Tests     | `npm test`         | all pass            |
| Lint      | `npm run lint`     | exit 0              |
| Typecheck | `npx tsc --noEmit` | exit 0, no output   |
| Build     | `npm run build`    | exit 0              |

## Scope

**In scope** (the only files you should modify):
- `app/lib/search.ts`
- `app/lib/search.test.ts`
- `app/components/Directory.tsx`
- `app/components/About.tsx`

**Out of scope** (do NOT touch, even though they look related):
- `app/layout.tsx` — the Umami script is already correct.
- `.env` — never commit it or add values to it.
- Logging successful searches, clicks, or anything else.
- Any new analytics package or backend.

## Git workflow

- Branch: `advisor/006-log-failed-searches`
- The repo uses plain descriptive sentences for commit messages.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Confirm plan 004 has landed

**Verify**: `grep -c 'export function matchTier' app/lib/search.ts` → prints `1`.
If not, STOP.

### Step 2: Add the filter and its tests

Append to `app/lib/search.ts`:

```ts
// What to record for a search with no results, or null if it should not be logged.
// Skips likely personal details: email addresses, phone-like numbers, long text.
export function missQueryToLog(query: string): string | null {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (q.length < 2 || q.length > 30) return null;
  if (q.includes("@")) return null;
  if ((q.match(/\d/g) ?? []).length >= 5) return null;
  if (q.split(" ").length > 3) return null;
  return q;
}
```

In `app/lib/search.test.ts`, add `missQueryToLog` to the import from `./search`, then
append:

```ts
describe("missQueryToLog", () => {
  it("normalizes ordinary queries", () => {
    expect(missQueryToLog("  XYZ  ")).toBe("xyz");
    expect(missQueryToLog("Jamaica   Fire")).toBe("jamaica fire");
  });

  it("skips queries too short or too long to be useful", () => {
    expect(missQueryToLog("x")).toBeNull();
    expect(missQueryToLog("a".repeat(31))).toBeNull();
    expect(missQueryToLog("one two three four")).toBeNull();
  });

  it("skips likely personal details", () => {
    expect(missQueryToLog("someone@example.com")).toBeNull();
    expect(missQueryToLog("876 555 0100")).toBeNull();
  });
});
```

**Verify**: `npm test` → all pass, with 14 tests in `app/lib/search.test.ts`.

### Step 3: Send the event from the directory

Edit `app/components/Directory.tsx`:

1. Add `missQueryToLog` to the existing import from `../lib/search`.

2. Below the imports, add:

   ```ts
   declare global {
     interface Window {
       // Set by the Umami script in layout.tsx. Missing when blocked or not configured.
       umami?: { track: (event: string, data?: Record<string, string>) => void };
     }
   }
   ```

3. Inside the `Directory` component, next to the other refs, add:

   ```ts
   // Searches already recorded on this visit, so a repeat isn't counted twice.
   const loggedMisses = useRef<Set<string>>(new Set());
   ```

4. Immediately after the `filteredAndSortedAcronyms` `useMemo`, add:

   ```ts
   // Record a search with no results once the visitor pauses, so half-typed words
   // aren't logged. Skipped while a category filter is on, since the acronym may
   // simply be in another category.
   useEffect(() => {
     if (filteredAndSortedAcronyms.length > 0 || activeCategories.size > 0) return;
     const query = missQueryToLog(searchTerm);
     if (!query || loggedMisses.current.has(query)) return;
     const timer = setTimeout(() => {
       loggedMisses.current.add(query);
       window.umami?.track("search-miss", { query });
     }, 1500);
     return () => clearTimeout(timer);
   }, [filteredAndSortedAcronyms, activeCategories, searchTerm]);
   ```

**Verify**: `npx tsc --noEmit && npm run lint` → exit 0.

### Step 4: Tell visitors

In `app/components/About.tsx`, add this paragraph directly after the existing
paragraph in the "How to use it" panel, using the same classes:

```tsx
        <p className="text-xs text-slate-500 font-light max-w-2xl leading-relaxed text-pretty">
          When a search finds nothing, we record the words you searched for in our
          analytics, so we know which acronyms to add next. Please don&apos;t type
          personal details into the search box.
        </p>
```

**Verify**: `grep -c 'we record the words you searched for' app/components/About.tsx` → prints `1`.

### Step 5: Run all checks

**Verify**: `npm test && npm run lint && npx tsc --noEmit && npm run build` → exit 0.

## Test plan

- 3 new tests in `app/lib/search.test.ts` for `missQueryToLog`, as in Step 2.
- The timing and sending in the component aren't unit tested because the repo has no
  component test setup. See the manual check below.

## Done criteria

- [ ] `npm test` exits 0, with 14 tests in `app/lib/search.test.ts`
- [ ] `npm run lint`, `npx tsc --noEmit` and `npm run build` exit 0
- [ ] `grep -c 'window.umami?.track("search-miss"' app/components/Directory.tsx` prints `1`
- [ ] `grep -c 'we record the words you searched for' app/components/About.tsx` prints `1`
- [ ] `git status` shows only the 4 in-scope files and `plans/README.md` changed
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- Plan 004 hasn't landed.
- Lint rejects the effect or the `declare global` block. Report the rule instead of
  disabling it.
- You find `window.umami` is already declared elsewhere with a different type.
- `layout.tsx` no longer loads Umami.

## Maintenance notes

- **Owner:** the data appears in Umami under Events, as `search-miss` with a `query`
  property. The owner should confirm this after the first deploy by searching a
  made-up word on the live site, because the executor can't reach the live dashboard.
- A reviewer should check by hand: in the browser console on a local build, run
  `window.umami = { track: console.log }`, search "zzzz", wait 2 seconds, and confirm
  it logs once.
- Words typed can still be a person's name, which the filter can't detect. Keep the
  About notice, and review the log only to find missing acronyms.
- The About wording is user-facing, so the owner may want to adjust it.
