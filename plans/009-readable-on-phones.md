# Plan 009: Make the site readable and stable on phones

> **Executor instructions**: Follow this plan step by step. Run every verification
> command and confirm the expected result before moving on. If a STOP condition
> occurs, stop and report. When done, update this plan's row in `plans/README.md`,
> unless a reviewer dispatched you and told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat advisor/008-copy-failure-and-satire-label..HEAD -- app`
> Any output means the code moved. Compare the excerpts below; on a mismatch, STOP.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/008-copy-failure-and-satire-label.md (builds on its branch)
- **Category**: bug
- **Planned at**: commit `cdf454a`, 2026-11-01

## Why this matters

Measured in Chrome at 375px wide: every page scrolls sideways by 2px because the header
is too wide (`#navigation-cluster` ends at 377px), and "About Us" wraps onto two lines.
The search box and sort menu use 12px text and the Daily Puzzle box uses 14px. iPhones
zoom the page when a field under 16px is tapped. Badges are 9px, card descriptions are
12px in a light weight, and `text-slate-400` is about 2.6:1 on white, below the 4.5:1
accessibility minimum for text. This site's visitors are largely on phones.

## Current state

Styling is Tailwind utility classes inline in each component. Desktop should stay close
to how it looks today: phone sizes use the base class and `sm:` restores the desktop size.

`app/components/Header.tsx:29`:
```tsx
<Link href="/" className="flex items-center gap-3" id="app-branded-link">
```
`Header.tsx:36-38`:
```tsx
<span className="font-sans text-[12px] font-black uppercase tracking-wider text-[#2a4d69] leading-tight">
  Acronyms JA
</span>
```
`Header.tsx:42-44`:
```tsx
<div className="flex items-center gap-4 sm:gap-6" id="navigation-cluster">
  {/* Centralized text navigation */}
  <div className="flex items-center gap-4 sm:gap-5 font-mono text-[10px] sm:text-[10.5px] font-extrabold uppercase tracking-widest">
```
`Header.tsx:49`: ``className={`transition active:scale-[0.96] py-1 cursor-pointer ${``

`Header.tsx:64-74`:
```tsx
<a
  href={siteConfig.proposeUrl}
  target="_blank"
  rel="noopener noreferrer"
  className="rounded-lg bg-[#2a4d69] hover:bg-[#1e3d59] duration-150 transition active:scale-[0.96] text-white font-bold text-[10.5px] sm:text-[11px] px-3.5 py-1.5 flex items-center gap-1.5 shadow-xs whitespace-nowrap"
  id="propose-acronym-google-form-btn"
>
  <PlusCircle className="h-3.5 w-3.5" />
  <span className="hidden sm:inline">Propose Acronym</span>
  <span className="inline sm:hidden">Propose</span>
</a>
```

`Directory.tsx` search input has `py-3 text-xs bg-[#fdfdfd]` in its `className` and
`placeholder="Query acronyms (e.g. NHT, HEART), full expanded names, or description keywords..."`.
The sort `<select>` has `className="w-full appearance-none bg-transparent border-none py-2 pl-8 pr-8 focus:outline-none font-bold cursor-pointer m-0 leading-tight"`.
`Daily.tsx` `#daily-input` has `px-4 py-3 text-sm font-bold uppercase`.
`Guess.tsx:222`: `<div className="mt-3 flex items-center justify-center gap-1.5 font-display">`,
which can't wrap, so a long acronym such as HEART/NSTA can overflow on a phone.

## Commands

| Purpose   | Command            | Expected |
|-----------|--------------------|----------|
| Install   | `npm ci`           | exit 0   |
| Tests     | `npm test`         | all pass |
| Lint      | `npm run lint`     | exit 0   |
| Typecheck | `npx tsc --noEmit` | exit 0   |
| Build     | `npm run build`    | exit 0   |

## Scope

**In scope**: `app/layout.tsx` and these in `app/components/`: `About.tsx`, `Daily.tsx`,
`Directory.tsx`, `GamePageShell.tsx`, `Games.tsx`, `Guess.tsx`, `Header.tsx`, `Quiz.tsx`.

**Out of scope**: colours other than those named here; `CATEGORY_META` badge colours;
layout changes other than those named; behaviour; `aria-*` attributes and card structure
(that's plan 010); `app/lib/`; `app/globals.css`.

## Git workflow

Branch `advisor/009-readable-on-phones`. Plain descriptive commit messages. Do not push.

## Steps

### Step 1: Stop the header overflowing

In `app/components/Header.tsx`:

1. Link class: `flex items-center gap-2 sm:gap-3`.
2. Brand text span: add `max-[359px]:hidden` to its classes, so very narrow phones show
   the logo only.
3. Cluster class: `flex items-center gap-3 sm:gap-6`.
4. Nav wrapper class: `flex items-center gap-3 sm:gap-5 font-mono text-[11px] font-extrabold uppercase tracking-wide sm:tracking-widest whitespace-nowrap`.
5. Tab class: change `py-1` to `py-2`.
6. Propose link: add `aria-label="Propose an acronym"`, change `text-[10.5px] sm:text-[11px] px-3.5 py-1.5` to
   `text-[11px] px-2.5 sm:px-3.5 py-2 sm:py-1.5`, and delete the
   `<span className="inline sm:hidden">Propose</span>` line. On phones it becomes an icon.

**Verify**: `grep -c 'inline sm:hidden' app/components/Header.tsx` prints `0`.

### Step 2: Stop inputs triggering iPhone zoom

- `Directory.tsx` search input: change `text-xs` to `text-base sm:text-xs`, and change the
  placeholder to `Search acronyms or keywords`.
- `Directory.tsx` sort `<select>`: add `text-base sm:text-xs`.
- `Daily.tsx` `#daily-input`: change `text-sm` to `text-base sm:text-sm`.

**Verify**: `grep -c 'text-base sm:text-xs' app/components/Directory.tsx` prints `2`.
`grep -c 'text-base sm:text-sm' app/components/Daily.tsx` prints `1`. `grep -c 'Query acronyms' app/components/Directory.tsx` prints `0`.

### Step 3: Apply the readable-text rules everywhere in scope

Apply these four rules across all in-scope files, in this order:

1. Any `className` containing both `text-xs` and `font-light`: replace `text-xs` with
   `text-sm sm:text-xs`.
2. Remove every `font-light`.
3. Replace `text-[9px]`, `text-[10px]` and `text-[10.5px]` with `text-[11px]`.
4. Replace every `text-slate-400` with `text-slate-500`, including prefixed forms such as
   `placeholder:text-slate-400`.

**Verify**: `grep -rnE 'font-light|text-\[(9|10|10\.5)px\]|text-slate-400' app --include='*.tsx'`
→ no matches.

### Step 4: Fix the remaining small items in `Directory.tsx`

- Card full name (`<p>` with `mt-2 text-xs font-bold text-pretty`): change `text-xs` to `text-sm sm:text-xs`.
- Card description: change `text-slate-500` to `text-slate-600`.
- Clock icon inside the year badge: change `h-2 w-2` to `h-2.5 w-2.5`.
- Category chips (the All chip and the mapped chips): change `px-2.5 py-1 text-[11px]` to `px-3 py-1.5 text-xs`.
- Chip count: change `opacity-60` to `opacity-80`.
- Card copy button: change `rounded-lg p-1.5` to `rounded-lg p-2`.
- Grid and list buttons: change `p-1.5 rounded-md` to `p-2 rounded-md`.

**Verify**: `grep -c 'opacity-60' app/components/Directory.tsx` prints `0`.

### Step 5: Let long acronyms wrap in the Guess game

In `app/components/Guess.tsx`, add `flex-wrap` to the row at line 222.

**Verify**: `grep -c 'mt-3 flex flex-wrap items-center justify-center' app/components/Guess.tsx` prints `1`.

### Step 6: Run all checks

**Verify**: `npm test`, `npm run lint`, `npx tsc --noEmit` and `npm run build` all exit 0.

## Test plan

No unit tests, as this is styling. The reviewer measures phone layout in Chrome at 320px
and 375px and compares screenshots.

## Done criteria

- [ ] The Step 1, 2, 3, 4 and 5 grep checks hold
- [ ] `npm test`, lint, typecheck and build exit 0
- [ ] The diff against the base branch lists only in-scope files
- [ ] `git diff advisor/008-copy-failure-and-satire-label..HEAD | grep -E '^[+-]' | grep -vE 'class|placeholder|Propose|^(\+\+\+|---)'` shows nothing unexpected. Report anything it prints.

## STOP conditions

- A rule in Step 3 would change text on a dark background and make it unreadable.
- A change appears to need new CSS or a new dependency.
- The excerpts don't match the code.

## Maintenance notes

- Inputs must stay at 16px or larger on phones, or iPhones will zoom in again.
- New body text should avoid `font-light` and `text-slate-400`.
- Not every control reaches a 44px tap target. Doing that fully needs a design pass.
