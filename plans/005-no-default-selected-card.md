# Plan 005: Stop the OPM card looking selected when the page loads

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md` — unless a reviewer dispatched you and told you they
> maintain the index.
>
> **Drift check (run first)**: `git diff --stat 0a3a05f..HEAD -- app/components/Directory.tsx`
> If that file changed since this plan was written, compare the "Current state"
> excerpts against the live code; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `0a3a05f`, 2026-10-31

## Why this matters

The selected state starts on the first entry in the data file, the Office of the
Prime Minister. So on every page load that one card is highlighted, even though
nobody chose it, which looks like a mistake or an endorsement. The highlight should
appear only after a visitor opens an entry.

## Current state

- `app/components/Directory.tsx` — the directory page, a client component.

The cause, `app/components/Directory.tsx:73-74`:

```ts
  // Selected detail state
  const [selectedId, setSelectedId] = useState<string>(defaultAcronyms[0]?.id ?? "");
```

How it's used, `app/components/Directory.tsx:458` and `482-486`:

```tsx
              const isSelected = item.id === selectedId;
...
                    isSelected
                      ? "bg-[#f0f4f8] border-[#adc2d2] ring-2 ring-[#2a4d69]/10 shadow-xs"
                      : "bg-white border-[#e0e0e0] hover:border-[#adc2d2] hover:shadow-xs"
```

The empty state is already safe. `app/components/Directory.tsx:189-191` returns
`null` when nothing matches, and the popup at line 550 requires a selected entry:

```tsx
      {isModalOpen && currentSelectedAcronym && (
```

Shared links set the selection themselves at line 128 and in `handleSelectCard` at
line 265, so they keep working.

The page is prerendered, so this class appears in the built HTML today. That makes
the fix checkable without a browser.

## Commands you will need

| Purpose   | Command            | Expected on success |
|-----------|--------------------|---------------------|
| Install   | `npm ci`           | exit 0              |
| Lint      | `npm run lint`     | exit 0              |
| Typecheck | `npx tsc --noEmit` | exit 0, no output   |
| Tests     | `npm test`         | all pass            |
| Build     | `npm run build`    | exit 0              |

## Scope

**In scope** (the only file you should modify):
- `app/components/Directory.tsx` (only line 74)

**Out of scope** (do NOT touch, even though they look related):
- The highlight after a popup closes. The last-viewed card staying highlighted is
  intended, as it helps visitors keep their place.
- The `defaultAcronyms` import, which is still used elsewhere in the file.
- Any styling.

## Git workflow

- Branch: `advisor/005-no-default-selected-card`
- The repo uses plain descriptive sentences for commit messages.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Record the bug in the current build

**Verify**: `npm run build && grep -c 'bg-\[#f0f4f8\]' .next/server/app/index.html` →
prints `1` or more. If it prints `0`, STOP, because the check can't prove the fix.

### Step 2: Start with nothing selected

Change `app/components/Directory.tsx:73-74` to:

```ts
  // The entry opened most recently. Empty until a visitor opens one or follows a link.
  const [selectedId, setSelectedId] = useState<string>("");
```

**Verify**: `npx tsc --noEmit && npm run lint` → exit 0.

### Step 3: Confirm the highlight is gone

**Verify**: `npm run build && grep -c 'bg-\[#f0f4f8\]' .next/server/app/index.html` →
prints `0`.

### Step 4: Run all checks

**Verify**: `npm test && npm run lint && npx tsc --noEmit` → exit 0.

## Test plan

No new unit test, because the repo has no component test setup. The built-HTML check
in Steps 1 and 3 is the regression check.

## Done criteria

- [ ] `grep -c 'bg-\[#f0f4f8\]' .next/server/app/index.html` prints `0` after a build
- [ ] `grep -c 'useState<string>(defaultAcronyms' app/components/Directory.tsx` prints `0`
- [ ] `npm test`, `npm run lint` and `npx tsc --noEmit` exit 0
- [ ] `git status` shows only `app/components/Directory.tsx` and `plans/README.md` changed
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- Step 1 prints `0`.
- Step 3 still prints a number above `0`, which means something else uses that class
  or something else sets the selection.
- Line 74 no longer matches the excerpt.

## Maintenance notes

- A reviewer should check by hand: load `/` and see no highlighted card, open an
  entry and close it and see that card highlighted, and open `/?id=nht` directly and
  see the popup for NHT.
- If line 74's selection gains another default in future, the same bug returns.
