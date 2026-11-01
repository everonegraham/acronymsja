# Plan 004: Make search forgiving and turn failed searches into proposals

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 0a3a05f..HEAD -- app/components/Directory.tsx .github/ISSUE_TEMPLATE/new-acronym.yml`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code; on a mismatch, treat it as a
> STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/001-data-rules-and-kmtr.md
- **Category**: direction
- **Planned at**: commit `0a3a05f`, 2026-10-31

## Why this matters

Search is the main job of this site, and it matches only exact text. "ministry
health", "heart nsta" and "N.H.T" all return nothing, although those entries exist.
When a search fails, the page offers no way forward, at the very moment a visitor
has found a gap in the directory. This plan makes search forgiving and adds a
"Propose this acronym" link, pre-filled from the search. It also corrects the
propose form, which still says "government" although the site covers all Jamaican
acronyms.

## Current state

- `app/components/Directory.tsx` — the directory page, a client component.
- `app/lib/site.ts` — `siteConfig.proposeUrl` is
  `https://github.com/everonegraham/acronymsja/issues/new?template=new-acronym.yml`.
- `.github/ISSUE_TEMPLATE/new-acronym.yml` — the propose form. Its first text field
  has `id: acronym`. GitHub pre-fills issue form fields from URL parameters named
  after the field id.

Highlighting, `app/components/Directory.tsx:20-37`:

```tsx
// Wrap every case-insensitive occurrence of `query` inside `text` in a <mark> so
// search hits are visually highlighted. Regex specials in the query are escaped
// so a user typing "(" or "." can't break the matcher.
function highlightMatch(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return parts.map((part, i) =>
    part.toLowerCase() === q.toLowerCase() ? (
```

Filtering and ranking, `app/components/Directory.tsx:194-222`:

```ts
  const filteredAndSortedAcronyms = useMemo(() => {
    const query = searchTerm.toLowerCase().trim();
    let result = [...acronyms];
    ...
    // Filter by text search (acronym, name, or description matches)
    if (query !== "") {
      result = result.filter(
        a =>
          a.acronym.toLowerCase().includes(query) ||
          a.fullName.toLowerCase().includes(query) ||
          a.description.toLowerCase().includes(query)
      );
    }

    // Relevance tier: where the query was found, lower is stronger. Used as the
    // primary sort key while searching so an acronym hit beats a description hit.
    const relevance = (a: (typeof acronyms)[number]) => {
      const ac = a.acronym.toLowerCase();
      if (ac === query) return 0;
      if (ac.startsWith(query)) return 1;
      if (ac.includes(query)) return 2;
      if (a.fullName.toLowerCase().includes(query)) return 3;
      return 4; // matched on description only
    };
```

Sorting, `app/components/Directory.tsx:244-251`:

```ts
    result.sort((a, b) => {
      // While searching, strongest matches surface first; the chosen sort breaks ties.
      if (query !== "") {
        const tier = relevance(a) - relevance(b);
        if (tier !== 0) return tier;
      }
      return bySort(a, b);
    });
```

Empty state, `app/components/Directory.tsx:429-446`:

```tsx
          <div className="rounded-xl border border-dashed border-[#adc2d2] bg-white p-12 text-center" id="empty-state-view">
            <AlertCircle className="mx-auto h-12 w-12 text-slate-400" />
            <h3 className="mt-4 text-base font-bold text-slate-800 text-balance">No Acronyms Found</h3>
            <p className="mt-2 text-xs text-slate-500 max-w-md mx-auto text-pretty">
              We couldn&apos;t find any results matching your search. Try entering a different keyword,
              or clearing the search to browse the full list.
            </p>
            <button
              onClick={() => {
                setSearchTerm("");
                setActiveCategories(new Set());
              }}
              className="mt-5 rounded-lg bg-[#2a4d69] px-4 py-2 text-xs font-bold text-white hover:bg-[#1d354b] transition active:scale-[0.96]"
              id="reset-empty-filters-btn"
            >
              Show All Acronyms
            </button>
          </div>
```

Propose form, `.github/ISSUE_TEMPLATE/new-acronym.yml:1-27`, in part:

```yaml
name: Propose a new acronym
description: Suggest a Jamaican government acronym to add to the registry.
...
      value: |
        Thanks for helping grow the registry! Fill in what you can — the more detail, the faster it can be reviewed and added.
...
  - type: input
    id: fullName
    ...
    validations:
      required: true
  - type: textarea
    id: description
```

Conventions and constraints:
- External links in this repo use `target="_blank" rel="noopener noreferrer"`, as in
  `app/components/Header.tsx:64-67`.
- The owner's product scope is **all Jamaican acronyms**. Never describe the site as
  government-only.
- The owner decided the directory stays **one page with a popup for each entry**.
  Don't add routes.
- Category meanings the form must reflect: **government** = ministries and central
  government departments; **public** = agencies, statutory bodies, public
  universities, state programmes; **private** = companies and business or trade
  bodies; **civic** = NGOs, faith bodies, unions, sports and professional
  associations; **other** = satire.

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
- `app/lib/search.ts` (create)
- `app/lib/search.test.ts` (create)
- `app/components/Directory.tsx`
- `.github/ISSUE_TEMPLATE/new-acronym.yml`

**Out of scope** (do NOT touch, even though they look related):
- The search box placeholder and sort options.
- Logging failed searches — that's plan 006.
- Fuzzy or typo-tolerant matching and any new search library.
- `app/lib/site.ts` — the base URL is already right.
- The `selectedId` state in `Directory.tsx` — that's plan 005.

## Git workflow

- Branch: `advisor/004-forgiving-search`
- The repo uses plain descriptive sentences for commit messages.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Create the search module

Create `app/lib/search.ts` with exactly this content:

```ts
import type { Acronym } from "./acronyms";

// Dots and apostrophes vanish so "N.H.T" reads as "nht" and "men's" as "mens".
function normalizeText(s: string): string {
  return s.toLowerCase().replace(/['’.]/g, "");
}

function compact(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Search words in a query: "HEART/NSTA" -> ["heart", "nsta"], "N.H.T" -> ["nht"].
export function queryTokens(query: string): string[] {
  return normalizeText(query).split(/[^a-z0-9]+/).filter(Boolean);
}

// How strongly an entry matches, lower is stronger: 0 exact acronym, 1 acronym
// prefix, 2 acronym substring, 3 all words in the full name, 4 all words somewhere
// in the entry. Returns null for no match. Words may appear in any order.
export function matchTier(entry: Acronym, query: string): number | null {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return null;
  const joined = tokens.join("");
  const acronym = compact(entry.acronym);
  if (acronym === joined) return 0;
  if (acronym.startsWith(joined)) return 1;
  if (acronym.includes(joined)) return 2;
  const name = normalizeText(entry.fullName);
  if (tokens.every((t) => name.includes(t))) return 3;
  const all = normalizeText(`${entry.acronym} ${entry.fullName} ${entry.description}`);
  if (tokens.every((t) => all.includes(t))) return 4;
  return null;
}

// The propose form URL, with the acronym field filled in when the failed search
// looks like an acronym. "acronym" is the field id in new-acronym.yml.
export function proposeUrlFor(query: string, baseUrl: string): string {
  const q = query.trim();
  if (!/^[A-Za-z][A-Za-z0-9./&-]{1,14}$/.test(q)) return baseUrl;
  return `${baseUrl}&acronym=${encodeURIComponent(q.toUpperCase())}`;
}
```

**Verify**: `npx tsc --noEmit` → exit 0.

### Step 2: Add the tests

Create `app/lib/search.test.ts` with exactly this content:

```ts
import { describe, it, expect } from "vitest";
import { acronymsData, type Acronym } from "./acronyms";
import { matchTier, proposeUrlFor, queryTokens } from "./search";

const entry = (over: Partial<Acronym>): Acronym => ({
  id: "x",
  acronym: "NHT",
  category: "public",
  fullName: "National Housing Trust",
  description: "Provides housing finance to contributors.",
  ...over,
});

const hits = (query: string) =>
  acronymsData.filter((a) => matchTier(a, query) !== null).map((a) => a.acronym);

describe("queryTokens", () => {
  it("splits on punctuation and removes dots", () => {
    expect(queryTokens("HEART/NSTA")).toEqual(["heart", "nsta"]);
    expect(queryTokens("N.H.T.")).toEqual(["nht"]);
    expect(queryTokens("  (  ")).toEqual([]);
  });
});

describe("matchTier", () => {
  it("ranks acronym hits above name hits above description hits", () => {
    const e = entry({});
    expect(matchTier(e, "nht")).toBe(0);
    expect(matchTier(e, "nh")).toBe(1);
    expect(matchTier(e, "ht")).toBe(2);
    expect(matchTier(e, "housing trust")).toBe(3);
    expect(matchTier(e, "finance")).toBe(4);
    expect(matchTier(e, "zebra")).toBeNull();
  });

  it("matches words in any order", () => {
    expect(matchTier(entry({}), "trust housing")).toBe(3);
  });

  it("returns null for a query with no letters or digits", () => {
    expect(matchTier(entry({}), "(")).toBeNull();
  });
});

describe("real directory searches", () => {
  it("finds dotted acronyms", () => {
    expect(hits("N.H.T")).toContain("NHT");
  });

  it("finds a name when small words are left out", () => {
    expect(hits("ministry health")).toContain("MOHW");
  });

  it("finds HEART/NSTA however it is typed", () => {
    expect(hits("heart nsta")).toContain("HEART/NSTA");
    expect(hits("heartnsta")).toContain("HEART/NSTA");
    expect(hits("HEART/NSTA")).toContain("HEART/NSTA");
  });

  it("finds both JCC organisations", () => {
    expect(hits("JCC").filter((a) => a === "JCC")).toHaveLength(2);
  });
});

describe("proposeUrlFor", () => {
  const base = "https://github.com/o/r/issues/new?template=new-acronym.yml";

  it("fills in the acronym field for an acronym-like query", () => {
    expect(proposeUrlFor(" xyz ", base)).toBe(`${base}&acronym=XYZ`);
  });

  it("encodes special characters", () => {
    expect(proposeUrlFor("a&b", base)).toBe(`${base}&acronym=A%26B`);
  });

  it("leaves the URL alone for a phrase", () => {
    expect(proposeUrlFor("housing for students", base)).toBe(base);
  });
});
```

**Verify**: `npm test` → all pass, with 11 tests in `app/lib/search.test.ts`.

### Step 3: Use it in the directory

Edit `app/components/Directory.tsx`:

1. Add imports below the existing `../lib/acronyms` import:

   ```ts
   import { matchTier, proposeUrlFor, queryTokens } from "../lib/search";
   import { siteConfig } from "../lib/site";
   ```

2. Replace `highlightMatch` (lines 20-37) with this version, which highlights each
   search word:

   ```tsx
   // Wrap every occurrence of each search word inside `text` in a <mark> so hits are
   // visually highlighted. Words contain only letters and digits, so they are safe
   // inside a regular expression. Longer words go first so they win over shorter ones.
   function highlightMatch(text: string, query: string): React.ReactNode {
     const tokens = queryTokens(query);
     if (tokens.length === 0) return text;
     const pattern = [...tokens].sort((a, b) => b.length - a.length).join("|");
     const wanted = new Set(tokens);
     const parts = text.split(new RegExp(`(${pattern})`, "gi"));
     return parts.map((part, i) =>
       wanted.has(part.toLowerCase()) ? (
         <mark key={i} className="rounded-sm bg-[#fdf0a8] text-inherit">
           {part}
         </mark>
       ) : (
         <React.Fragment key={i}>{part}</React.Fragment>
       ),
     );
   }
   ```

3. In `filteredAndSortedAcronyms`:
   - Change `const query = searchTerm.toLowerCase().trim();` to
     `const query = searchTerm.trim();`.
   - Replace the text filter and the whole `relevance` function (the block starting
     at the comment `// Filter by text search` and ending at the `};` of `relevance`)
     with:

     ```ts
     // Filter by text search. Strongest matches sort first; see matchTier.
     if (query !== "") {
       result = result.filter((a) => matchTier(a, query) !== null);
     }
     ```

   - In `result.sort`, change the tier line to:

     ```ts
     const tier = (matchTier(a, query) ?? 4) - (matchTier(b, query) ?? 4);
     ```

4. Replace the contents of the empty state (from the `<h3>` through the `</button>`)
   with the block below. The propose link appears only when no category filter is
   on, because otherwise the acronym may simply be in another category.

   ```tsx
   <h3 className="mt-4 text-base font-bold text-slate-800 text-balance">
     {searchTerm.trim() ? <>No results for &ldquo;{searchTerm.trim()}&rdquo;</> : "No Acronyms Found"}
   </h3>
   <p className="mt-2 text-xs text-slate-500 max-w-md mx-auto text-pretty">
     Try a different keyword, or clear the search to browse the full list. If an
     acronym is missing, you can propose it for the directory.
   </p>
   <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-3">
     {activeCategories.size === 0 && (
       <a
         href={proposeUrlFor(searchTerm, siteConfig.proposeUrl)}
         target="_blank"
         rel="noopener noreferrer"
         className="rounded-lg bg-[#2a4d69] px-4 py-2 text-xs font-bold text-white hover:bg-[#1d354b] transition active:scale-[0.96]"
         id="empty-state-propose-link"
       >
         Propose this acronym
       </a>
     )}
     <button
       onClick={() => {
         setSearchTerm("");
         setActiveCategories(new Set());
       }}
       className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:border-[#adc2d2]/60 hover:bg-slate-50 transition active:scale-[0.96]"
       id="reset-empty-filters-btn"
     >
       Show All Acronyms
     </button>
   </div>
   ```

**Verify**: `npx tsc --noEmit && npm run lint` → exit 0.
`grep -n 'const relevance' app/components/Directory.tsx` → no matches.

### Step 4: Correct the propose form

Edit `.github/ISSUE_TEMPLATE/new-acronym.yml`:

1. Change the `description` on line 2 to:
   `Suggest a Jamaican acronym to add to the directory.`
2. In the welcome text, change "grow the registry" to "grow the directory".
3. Insert this field immediately after the `fullName` field, keeping its indentation:

   ```yaml
     - type: dropdown
       id: category
       attributes:
         label: Category
         description: Which best describes it? Choose "Not sure" if you don't know.
         options:
           - Government (ministries, central government departments)
           - Public (agencies, statutory bodies, public universities, state programmes)
           - Private (companies, business and trade bodies)
           - Civic (NGOs, faith bodies, unions, sports and professional associations)
           - Other
           - Not sure
       validations:
         required: false
   ```

**Verify**: `node -e "const y=require('js-yaml').load(require('fs').readFileSync('.github/ISSUE_TEMPLATE/new-acronym.yml','utf8'));console.log(y.body.map(b=>b.id).filter(Boolean).join(','))"` →
prints `acronym,fullName,category,description,established,source`.
`grep -ci 'government acronym\|registry' .github/ISSUE_TEMPLATE/new-acronym.yml` → prints `0`.

### Step 5: Run all checks

**Verify**: `npm test && npm run lint && npx tsc --noEmit && npm run build` → exit 0.

## Test plan

- 11 new tests in `app/lib/search.test.ts`, as listed in Step 2. They include
  searches against the real data: "N.H.T", "ministry health", three forms of
  HEART/NSTA, and both JCC entries.
- Modelled on `app/lib/acronyms.test.ts`.
- The component has no test setup, so the highlighting and empty state need a look
  by hand (see below).

## Done criteria

- [ ] `npm test` exits 0, including 11 tests in `app/lib/search.test.ts`
- [ ] `npm run lint`, `npx tsc --noEmit` and `npm run build` exit 0
- [ ] `grep -c 'empty-state-propose-link' app/components/Directory.tsx` prints `1`
- [ ] `grep -c 'const relevance' app/components/Directory.tsx` prints `0`
- [ ] The form parses and lists the fields as in Step 4
- [ ] `git status` shows only the 4 in-scope files and `plans/README.md` changed
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- A "real directory searches" test fails, which would mean the entries have changed.
- The excerpts above no longer match `Directory.tsx`, for example because plan 005
  landed and moved lines. Line numbers may shift; the code itself must still match.
- You think a new dependency is needed. It isn't.
- `js-yaml` can't be loaded from `node_modules`. Report it rather than installing it.

## Maintenance notes

- If `id: acronym` in the form is ever renamed, update `proposeUrlFor`.
- A reviewer should check by hand: search "ministry health" and see both words
  highlighted; search "zzz" and confirm the link opens the form with `ZZZ` filled in.
- Short common words now match more widely because each word is matched on its own.
  Strong matches still sort first, so this should be fine, but watch for complaints.
- Plan 006 adds failed-search logging to this module.
