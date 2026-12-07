# Acronyms JA

A fast, searchable directory of Jamaican acronyms and abbreviations — spanning government ministries, public agencies, private companies, universities, civic organisations, and everyday programmes — plus three games (**Daily Puzzle**, **Quiz**, and **Guess**).

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router, statically prerendered)
- [React 19](https://react.dev) + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com)
- [Vitest](https://vitest.dev) for data, search, daily schedule, and game-engine tests

## Local development

Requires Node.js `>=20.9.0` (see `.nvmrc`).

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Verification scripts

```bash
npx tsc --noEmit   # Typecheck
npm run lint       # ESLint
npm test           # Vitest suite
npm run build      # Production static build
```

## Optional environment variables

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Canonical origin (defaults to `https://acronymsja.com`) |
| `NEXT_PUBLIC_PROPOSE_FORM_URL` | Override the default Propose Google Form URL (plain or pre-filled link) |
| `NEXT_PUBLIC_PROPOSE_ACRONYM_FIELD` | Override the Google Forms `entry.XXXX` field ID if passing a plain form URL |
| `NEXT_PUBLIC_CORRECTION_FORM_URL` | Override the default Report-a-Mistake Google Form URL (plain or pre-filled link) |
| `NEXT_PUBLIC_CORRECTION_ENTRY_FIELD` | Override the Google Forms `entry.XXXX` field ID if passing a plain form URL |
| `NEXT_PUBLIC_UMAMI_SRC` | Optional Umami analytics script URL |
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | Optional Umami website ID |

## Open data & browser search

- [`/api/acronyms.json`](app/api/acronyms.json/route.ts) — statically generated JSON export of the full acronym directory with CORS enabled for reuse with attribution
- [`/manifest.webmanifest`](app/manifest.ts) — web app manifest for installing Acronyms JA as a standalone app
- [`/opensearch.xml`](public/opensearch.xml) — OpenSearch descriptor so browsers can add Acronyms JA as an address-bar search engine

## Contributing data

Entries live in [`app/lib/acronyms.json`](app/lib/acronyms.json) and are validated by [`app/lib/acronyms.test.ts`](app/lib/acronyms.test.ts). To propose a new acronym or report an error, open an issue using the templates in `.github/ISSUE_TEMPLATE/`.
