# BriefReady

Turn messy client requests into clear, reviewable project briefs.

## Overview

BriefReady is a web application that analyses an incomplete or ambiguous client request
and turns it into a structured, reviewable project brief. Each extracted requirement
keeps a source quote, contradictions and missing decisions are surfaced, clarification
questions are prioritised, and the final brief is generated from approved project state.

## Problem statement

Client requests for websites and small software projects are often vague, internally
contradictory and missing key decisions (deadlines, responsibilities, payments). Turning
those requests into a buildable scope involves a lot of back-and-forth, and important
details are easily lost or invented.

## Proposed solution

BriefReady applies a deterministic analysis engine to the request text, extracts
candidate requirements with supporting evidence, and guides the user through:

- reviewing and editing requirements
- answering prioritised clarification questions
- resolving contradictions
- comparing changed client scope against the approved baseline
- generating an editable project brief and checklist

An optional AI-assisted mode (Gemini, server-side) can add extra requirement candidates;
the deterministic local engine always remains the default and the source of truth for
readiness and approval.

## Core features

- **Guest mode** — works without an account or any external service
- **Deterministic requirement extraction** — rule-based extraction with source evidence
- **Classification and dispositions** — Confirmed / Unclear / Missing, Included / Excluded / Deferred
- **Adaptive clarification questions** — prioritised from unclear/missing decisions
- **Contradiction detection** — conflicting statements flagged and blocked from readiness
- **Readiness assessment** — transparent blockers and progress factors
- **Scope comparison** — compare a new client reply against the approved baseline
- **Final brief** — editable, copyable, printable, with a deliverables checklist
- **Optional Gemini-assisted extraction** — validated, quoted, never overrides approvals
- **Supabase authentication & persistence** — optional, with row-level security and versions
- **Temporary guest session recovery** — opt-in, stored in the browser tab

## Application workflow

1. Start a project and paste the client request.
2. Choose local analysis (default) or AI-assisted analysis.
3. Review the extracted requirements, evidence and classification summary.
4. Answer prioritised clarification questions and resolve contradictions.
5. Generate the project brief; copy sections or print the checklist.
6. Optionally sign in to save projects, archive/restore them and track versions.

## Technology stack

- Next.js 16 (App Router) and React 19
- TypeScript
- Tailwind CSS v4
- Zustand for client state
- Zod for validation
- Supabase (`@supabase/ssr`) for optional auth and persistence
- Google GenAI (`@google/genai`) for optional AI-assisted extraction
- Vitest for unit tests; Playwright for browser tests

## Architecture overview

```
src/
  app/            Next.js routes (landing, new, workspace, brief, auth, api)
  components/     UI primitives and layout
  store/          Zustand project store (analysis state, editing, saving)
  lib/
    analysis/     deterministic engine: extraction rules, assessment, scope
    ai/           Gemini integration (server-side only)
    supabase/     browser/server clients and project persistence
  proxy.ts        Supabase SSR session refresh + route guard (Next.js 16 proxy)
supabase/migrations/   SQL schema, RLS policies, versioning RPC
evaluation/      evaluation fixtures, labels and benchmark scripts
tests/           unit, regression, database integration and browser tests
scripts/         environment setup and validation utilities
```

## Local installation

Requirements: Node.js 20.9+ (an LTS release recommended) and npm.

```bash
npm install
npm run dev
```

Open http://localhost:3000. No environment variables are required for the guest
workflow.

## Environment configuration

All variables are optional. Copy `.env.example` to `.env.local` (or run
`npm run setup:env` for masked interactive setup):

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (auth + persistence) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable (anon) key — browser-safe |
| `GEMINI_API_KEY` | Gemini API key — server-side only, never `NEXT_PUBLIC_*` |
| `GEMINI_MODEL` | e.g. `gemini-3.1-flash-lite` |
| `PUBLIC_AI_ENABLED` | `false` (default) disables public AI-assisted analysis; set `true` to enable |

Validate with `npm run check:env` (prints presence/format only — never values).

### Supabase setup

Apply the migrations in `supabase/migrations/` in order (or the consolidated
`supabase/combined_migration.sql` for a fresh development project). Then in the Supabase
dashboard set the Site URL and Redirect URLs for the deployed origin:

- `https://<your-site>/auth/callback`
- `https://<your-site>/auth/reset-password`

See DEPLOYMENT.md for the full procedure.

### Gemini integration

Optional. Set `GEMINI_API_KEY` and `GEMINI_MODEL`, and enable `PUBLIC_AI_ENABLED=true`.
Requests go through the server-only `/api/analyze` route with structured JSON output,
schema validation, quote verification, timeouts, size limits and local fallback.

## Testing instructions

```bash
npm test               # unit / store / regression tests (Vitest)
npx tsc --noEmit       # TypeScript
npm run lint           # ESLint
npm run build          # production build
npx playwright test    # browser tests (starts the dev server)
npm run evaluate       # original evaluation benchmark
npm run evaluate:holdout
npm run evaluate:blind
```

See TESTING.md for what each suite covers.

## Netlify deployment instructions

1. Connect the repository to Netlify (automatic Next.js integration).
2. Build command: `npm run build`; publish directory: `.next` (see `netlify.toml`).
3. Add environment variables in the Netlify dashboard (Site configuration → Environment
   variables): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   and optionally `GEMINI_API_KEY`, `GEMINI_MODEL`, `PUBLIC_AI_ENABLED`.
4. Set Supabase redirect URLs to the deployed origin.
5. Deploy.

Full details are in DEPLOYMENT.md.

## Known limitations

- The analysis engine is rule-based; recall on unseen wording is imperfect (see the
  evaluation datasets under `evaluation/` for measured behaviour).
- Evaluation labels are provisional and await human review.
- Deferred/optional feature detection and domain-specific vocabulary remain limited.
- API rate limiting is per-instance in a serverless environment.
- Live authentication verification is deferred until after deployment.

## Team details

- **Team name:** BlackBulls
- **Team leader:** Moksh Gupta
- **Team member:** Jasvinder Singh
- **College:** Tilak Raj Chaddha Institute of Management and Technology
- **Course:** BCA Cloud Technology and Information Security

## Documentation

- [DEPLOYMENT.md](./DEPLOYMENT.md) — Netlify deployment and Supabase setup
- [TESTING.md](./TESTING.md) — test commands, coverage and evidence locations
- [docs/DEMO_SCRIPT.md](./docs/DEMO_SCRIPT.md) — three-minute demonstration script
- [evaluation/README.md](./evaluation/README.md) — evaluation datasets and benchmarks
