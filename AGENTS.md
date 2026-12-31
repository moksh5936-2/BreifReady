<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Engineering rules

CODE QUALITY

- Write concise, efficient, maintainable code.
- Prefer the simplest correct implementation.
- Minimise unnecessary lines of code.
- Do not sacrifice readability for shorter code.
- Avoid excessive comments and explanatory boilerplate.
- Comment only non-obvious logic, important invariants and security-sensitive decisions.
- Never comment obvious operations.
- Avoid unnecessary abstraction.
- Avoid premature optimisation.
- Avoid duplicate functions and repeated logic.
- Avoid unnecessary dependencies.
- Avoid unnecessary wrapper components.
- Avoid excessive file fragmentation.
- Prefer reusable functions over repetitive implementations.
- Use strict TypeScript.
- Avoid any, ts-ignore and unsafe type assertions.
- Prefer clear naming over explanatory comments.
- Do not create unused utilities or speculative features.
- Remove dead code introduced during development.
- Do not create giant monolithic components.
- Do not artificially enforce line-count limits.
- Do not introduce design patterns without practical benefit.
- Prefer native platform capabilities when sufficient.

PERFORMANCE

- Minimise client-side JavaScript.
- Avoid unnecessary React rerenders.
- Do not use useEffect for derived state.
- Avoid unnecessary memoisation.
- Avoid repeated network requests.
- Avoid loading entire libraries for individual utilities.
- Use efficient data structures.
- Avoid redundant database queries.
- Keep business logic independent of rendering.
- Perform expensive analysis only when inputs change.

SECURITY

- Never expose credentials.
- Validate untrusted data at system boundaries.
- Never store secrets in frontend code.
- Never commit environment files containing credentials.
- Never trust client-supplied ownership information.
- Never render raw untrusted HTML.
- Do not disable security controls to fix errors.
- Never fabricate successful test results.
- Never use mocked functionality as production logic.

AI AGENT BEHAVIOUR

- Inspect existing files before editing.
- Implement changes directly.
- Do not repeatedly explain your intentions.
- Keep progress messages short.
- Do not regenerate working code unnecessarily.
- Fix root causes.
- Never delete working functionality to pass tests.
- Never create fake features or dashboard metrics.
- Run actual validation commands.
- Report only meaningful implementation details.
- Do not create large markdown reports after every task.
- Do not repeatedly ask for confirmation.
- Never claim something works without verification.
- Do not perform destructive operations or publish externally without explicit authorisation.
