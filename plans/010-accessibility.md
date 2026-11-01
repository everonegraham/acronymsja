# Plan 010: Make the directory work with screen readers and keyboards

> **Executor instructions**: Follow this plan step by step. Run every verification
> command and confirm the expected result before moving on. If a STOP condition
> occurs, stop and report. When done, update this plan's row in `plans/README.md`,
> unless a reviewer dispatched you and told you they maintain the index.
>
> **Drift check (run first)**: `git diff --stat advisor/009-readable-on-phones..HEAD -- app/components/Directory.tsx app/globals.css`
> Any output means the code moved. Compare the excerpts below; on a mismatch, STOP.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MED, because it restructures the main card
- **Depends on**: plans/009-readable-on-phones.md (builds on its branch)
- **Category**: bug
- **Planned at**: commit `cdf454a`, 2026-11-01

## Why this matters

Screen readers meet unlabelled controls: the search box, the clear button, the sort menu,
and the grid and list buttons. Each card is a `div role="button"` with a real button inside,
which assistive technology handles badly. In the popup, Tab can escape into the page
behind, the page behind still scrolls, and closing it loses the keyboard user's place.
Animations ignore the system's "reduce motion" setting.

## Current state

`app/components/Directory.tsx`, all by content because line numbers may have shifted:

The card's outer element:

```tsx
<div
  key={item.id}
  role="button"
  tabIndex={0}
  data-card-index={idx}
  aria-label={`View details for ${item.acronym} — ${item.fullName}`}
  onClick={() => handleSelectCard(item.id)}
  onKeyDown={(e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleSelectCard(item.id);
    } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      focusCard(idx + 1);
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      if (idx === 0) searchInputRef.current?.focus();
      else focusCard(idx - 1);
    }
  }}
  className={`relative flex flex-col justify-between p-5 rounded-xl border transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 ${
```

The card's acronym:

```tsx
<span className="text-2xl font-black font-display tracking-tight text-slate-900">
  {highlightMatch(item.acronym, searchTerm)}
</span>
```

The wrapper around the card's copy button:
`<div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>`

The popup effect:

```ts
  // Modal keyboard behavior: Escape closes; focus moves into the dialog on open.
  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    document.addEventListener("keydown", onKeyDown);
    modalRef.current?.focus();
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isModalOpen, closeModal]);
```

`focusCard` finds `[data-card-index]` and calls `.focus()`, so it keeps working if that
attribute moves to the new button.

## Commands

| Purpose   | Command            | Expected |
|-----------|--------------------|----------|
| Install   | `npm ci`           | exit 0   |
| Tests     | `npm test`         | all pass |
| Lint      | `npm run lint`     | exit 0   |
| Typecheck | `npx tsc --noEmit` | exit 0   |
| Build     | `npm run build`    | exit 0   |

## Scope

**In scope**: `app/components/Directory.tsx`, `app/globals.css`.

**Out of scope**: visual redesign, card ids such as `acronym-card-nht`, the modal's Back
button behaviour, `?id=` links, and any new dependency.

## Git workflow

Branch `advisor/010-accessibility`. Plain descriptive commit messages. Do not push.

## Steps

### Step 1: Label the controls

Add to `Directory.tsx`:

- Search input: `aria-label="Search acronyms"`.
- Clear button (`#clear-search-btn`): `aria-label="Clear search"`.
- Sort `<select>`: `aria-label="Sort acronyms"`.
- Grid button: `aria-label="Grid view"` and `aria-pressed={viewMode === "grid"}`.
- List button: `aria-label="List view"` and `aria-pressed={viewMode === "list"}`.
- The "All" chip: `aria-pressed={activeCategories.size === 0}`.
- Card copy button: ``aria-label={`Copy link to ${item.acronym}`}``.
- Popup copy button: ``aria-label={`Copy link to ${currentSelectedAcronym.acronym}`}``.
- The `<p>` with "Showing … matching acronyms": `aria-live="polite"`.

**Verify**: `npx tsc --noEmit` exits 0. `grep -c 'aria-pressed' app/components/Directory.tsx` prints `4`.

### Step 2: Make each card a real button

1. On the outer card `div`, remove `role`, `tabIndex`, `data-card-index`, `aria-label`,
   `onClick` and `onKeyDown`. Keep `key` and `id`. In its class, replace
   `focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40` with
   `has-[[data-card-index]:focus-visible]:ring-2 has-[[data-card-index]:focus-visible]:ring-[#2a4d69]/40`.
2. Replace the acronym `<span>` shown above with this. The `after:` overlay stretches the
   button across the card, so clicking anywhere on the card still opens it:

   ```tsx
   <button
     type="button"
     data-card-index={idx}
     aria-label={`View details for ${item.acronym} — ${item.fullName}`}
     onClick={() => handleSelectCard(item.id)}
     onKeyDown={(e) => {
       if (e.key === "ArrowDown" || e.key === "ArrowRight") {
         e.preventDefault();
         focusCard(idx + 1);
       } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
         e.preventDefault();
         if (idx === 0) searchInputRef.current?.focus();
         else focusCard(idx - 1);
       }
     }}
     className="text-2xl font-black font-display tracking-tight text-slate-900 text-left focus:outline-none after:absolute after:inset-0 after:rounded-xl"
   >
     {highlightMatch(item.acronym, searchTerm)}
   </button>
   ```

3. Change the copy button's wrapper to
   `<div className="relative z-10 flex items-center gap-1.5">`, removing its `onClick`.
   `handleCopyText` already stops propagation.

**Verify**: `grep -c 'role="button"' app/components/Directory.tsx` prints `0`.
`npx tsc --noEmit` and `npm run lint` exit 0.

### Step 3: Keep focus inside the popup

Replace the popup effect shown above with:

```ts
  // Popup behaviour: Escape closes, Tab stays inside, the page behind doesn't scroll,
  // and closing returns keyboard focus to wherever it was.
  useEffect(() => {
    if (!isModalOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeModal();
        return;
      }
      if (e.key !== "Tab") return;
      const dialog = modalRef.current;
      const focusable = dialog?.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea");
      if (!dialog || !focusable || focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === dialog)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    modalRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [isModalOpen, closeModal]);
```

Then on the popup's `#modal-close-action-btn`, replace `focus:outline-none` with
`focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2a4d69]/40 focus-visible:ring-offset-2`.

**Verify**: `npx tsc --noEmit` and `npm run lint` exit 0.

### Step 4: Respect "reduce motion"

Append to `app/globals.css`:

```css
@media (prefers-reduced-motion: reduce) {
  *,
  ::before,
  ::after {
    animation-duration: 0.01ms !important;
    animation-delay: 0s !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

**Verify**: `grep -c 'prefers-reduced-motion' app/globals.css` prints `1`.

### Step 5: Run all checks

**Verify**: `npm test`, `npm run lint`, `npx tsc --noEmit` and `npm run build` all exit 0.

## Test plan

No unit tests, as the repo has no component test setup. The reviewer tests in Chrome:
clicking a card anywhere, Enter and arrow keys, the copy button not opening the popup,
Tab staying inside the popup, focus returning on close, and Back-button closing.

## Done criteria

- [ ] All step grep checks hold
- [ ] `npm test`, lint, typecheck and build exit 0
- [ ] The diff against the base branch lists only the 2 in-scope files

## STOP conditions

- Lint rejects mutating `document.body.style` in the effect, or `has-[...]` doesn't build.
- The excerpts don't match the code.
- Back-button or `?id=` code appears to need changing.

## Maintenance notes

- The stretched overlay means text in a card can't be selected by dragging. Clicking a card
  already opened it, so little is lost.
- New controls inside a card need `relative z-10` to sit above the overlay.
- Announcing game results to screen readers is deferred.
