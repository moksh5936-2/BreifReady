# Testing Guide

## Commands

| Command | What it does |
| --- | --- |
| `npm test` | Vitest unit / store / regression tests |
| `npx tsc --noEmit` | TypeScript type check |
| `npm run lint` | ESLint |
| `npm run build` | Production build |
| `npm run evaluate` | Evaluation benchmark over 20 fixtures |
| `npm run evaluate:holdout` | Independent holdout benchmark (12 fixtures) |
| `npx playwright install chromium` | Install the browser for Playwright tests |
| `npx playwright test tests/phase06-browser.test.ts` | Screenshot / responsive / console tests |
| `npx playwright test tests/phase06-journeys.test.ts` | End-to-end user journeys |

Playwright automatically starts `npm run dev` via `playwright.config.ts` (`webServer`).

## Test files

- `tests/engine-fixture.test.ts` — analysis engine fixtures + label regression tests
- `tests/phase12-regression.test.ts` — contradiction / scope regression tests
- `tests/salon.test.ts` — salon scenario
- `tests/store.test.ts` — state store + ProjectDataSchema round-trip persistence
- `tests/ai.test.ts` — Gemini integration (mocked), fallbacks, AI toggle
- `tests/database.integration.test.ts` — Supabase integration (skipped unless configured)
- `tests/phase06-browser.test.ts` — responsive screenshots, console/request errors
- `tests/phase06-journeys.test.ts` — journeys A–F

## Database integration tests

Require environment:

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
SUPABASE_TEST_SERVICE_ROLE_KEY   # optional, creates confirmed test users
```

Without them the tests are skipped (reported as skipped, not passed). They create
their own isolated users/projects and clean up afterwards. Do not point them at
production data.

## Browser tests

Screenshots are written to `artifacts/phase06/screenshots/`.

## Holdout evaluation

`npm run evaluate:holdout` runs the separate, previously unseen holdout dataset in
`evaluation/holdout/` and writes `evaluation/holdout/results/holdout-metrics.json`.
Its results are never merged with the original benchmark.

## Deferred live authentication verification

Live authentication verification (registration, email confirmation, password recovery,
authenticated browser journeys, authenticated database integration tests) is
**DEFERRED TO PHASE 08 — LIVE DEPLOYMENT VERIFICATION** and runs against the deployed
site. The corresponding executable tests remain in the repository.

## Evaluation

`npm run evaluate` writes:

- `evaluation/results/evaluation-results.json`
- `evaluation/results/benchmark-metrics.json`
- `evaluation/results/benchmark-before-after.md`

Expected labels in `evaluation/expected/labels.json` are provisional and pending
human review (see `evaluation/HUMAN_REVIEW_WORKSHEET.md`).

## Evidence (Phase 06)

```
artifacts/phase06/
  screenshots/
  test-results/
  benchmarks/
  logs/
```
