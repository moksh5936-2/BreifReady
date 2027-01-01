# Deployment Guide

BriefReady deploys to Netlify using Netlify's automatic Next.js integration. The app
requires server-side API routes, SSR, and dynamic project routes, so it must NOT be
exported as a static site.

## Prerequisites

- Node.js 20.9+ (an LTS release; `netlify.toml` pins `NODE_VERSION = "24"`)
- A Netlify site linked to this repository (deploy from Git or Netlify CLI)
- Optional: a Supabase project for authentication and persistence
- Optional: a Gemini API key for AI-assisted analysis

## Environment Variables

Set these in Netlify → Site configuration → Environment variables (or `.env.local` for
local development). See `.env.example`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | No | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | No | Supabase anon/publishable key |
| `GEMINI_API_KEY` | No | Gemini analysis |
| `GEMINI_MODEL` | No | Gemini model name |
| `PUBLIC_AI_ENABLED` | No | Set `false` to disable AI-assisted analysis |

Never commit `.env.local` or real credentials. Only `NEXT_PUBLIC_*` values are exposed
to the browser.

## Supabase Setup (Optional)

1. Create a Supabase project.
2. For a **fresh** development project, either apply the migration files in order
   (`supabase/migrations/0001..0004`) or run the consolidated file
   `supabase/combined_migration.sql` once (fresh projects only).
3. Authentication → URL Configuration (use each deployment's own origin — never a
   localhost origin for the deployed site):
   - Site URL: `https://<your-site>.netlify.app`
   - Redirect URLs:
     - `https://<your-site>.netlify.app/auth/callback`
     - `https://<your-site>.netlify.app/auth/reset-password`
   - Local development (optional, separate entries):
     - `http://localhost:3000/auth/callback`
     - `http://localhost:3000/auth/reset-password`
4. Enable email authentication.

The app derives redirect destinations at runtime from `window.location.origin`
(`/auth/callback`, `/auth/reset-password`); no localhost URL is hardcoded.

The app detects missing Supabase configuration and keeps the guest workflow working.

## Netlify Deployment

`netlify.toml` is included:

```toml
[build]
  command = "npm run build"
  publish = ".next"

[build.environment]
  NODE_VERSION = "24"
```

Netlify detects Next.js automatically and installs its Next.js runtime — no legacy
plugin entry is required in `netlify.toml`.

Steps:

1. Connect the repository to Netlify.
2. Confirm build command `npm run build` and that Netlify's Next.js runtime is active (automatic detection).
3. Add environment variables (optional).
4. Deploy.

The Next.js runtime handles server-side API routes (`/api/analyze`,
`/api/ai-status`), dynamic routes (`/workspace/[id]`, `/brief/[id]`), SSR session
handling and auth redirects. Do not convert the app to `output: "export"`.

### Authentication verification (deferred to Phase 08)

Live authentication verification (registration, email confirmation, password recovery,
authenticated journeys, authenticated database tests) is **DEFERRED TO PHASE 08 — LIVE
DEPLOYMENT VERIFICATION** and runs against the deployed site. The executable tests
remain in the repository (`tests/database.integration.test.ts`,
`tests/phase06-journeys.test.ts` Journey F).

### Verify after deploy

- `/` loads in guest mode with no credentials.
- `/new` → local analysis → `/workspace/[id]` works end to end.
- Direct navigation to `/workspace/<id>` and `/brief/<id>` works and survives refresh.
- `/auth/sign-in`, `/auth/sign-up`, `/auth/reset-password` load.
- `/api/ai-status` returns `{ configured: false }` when Gemini is not set.

## Serverless Rate Limiting Limitation

The `/api/analyze` route implements in-memory rate limiting (20 requests / 60s per IP)
and duplicate-submission detection. On serverless platforms (including Netlify
Functions) each invocation may run in a fresh instance, so these limits are
**per-instance, not global**. They are abuse deterrents, not a hard guarantee. For
production-grade global limits, use a shared store (e.g. Upstash Redis / Supabase table).

## Public AI Toggle

`PUBLIC_AI_ENABLED=false` disables AI-assisted analysis without removing local analysis.
The guest workflow is unaffected. The UI shows AI-assisted as unavailable and the
`/api/analyze` route returns 503 with a clear message.

## Error Handling

- Missing Supabase credentials → guest-only mode.
- Missing Gemini credentials → local analysis only.
- Gemini timeout / invalid response → falls back to local analysis with a clear message.
