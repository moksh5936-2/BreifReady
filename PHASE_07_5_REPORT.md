# Phase 07.5 — Requirement Extraction Generalisation and Intelligence Corrections

Feature freeze maintained. No deployment. Live auth verification remains deferred to
Phase 08. All numbers are deterministic local analysis unless stated otherwise.

## 1. Root causes of extraction failures

**Engine causes (general defects)**

1. **Dedupe key collision from clause-relative evidence offsets.** Several extractors
   record evidence `start` relative to the clause, not the input. The dedupe key was
   `ruleId|start`, so distinct matches in different clauses that happened to share an
   offset collapsed into one (e.g. `Blog` + `Testimonials` both start 16 in h12).
2. **Vocabulary limitations.** Common feature nouns were absent from `featureRe`
   (timetable, directions, map, postcode, quote, attendance, marks, order history,
   enquiry, orders, deliveries, favourites, wishlist, products), so many legitimate
   requirements were never extracted.
3. **Generic-noun collapsing.** Deliverable nouns `page`/`form` without a descriptor in
   the title meant a list like "home page, about page, contact page, pricing page"
   collapsed to a single `Page`.
4. **Verb-less form clauses.** `form` was not in the strong-noun list, so
   "an enquiry form." (no verb) produced nothing.
5. **Polite requests treated as optional.** `could` in "Could you also include a map?"
   triggered the "optional" heuristic → map was marked UNCLEAR/DEFERRED instead of
   CONFIRMED.
6. **Payment-conflict over-trigger.** The conflict rule fired on any negated payment
   mention + a payment requirement, so a plain exclusion ("No payments") became a
   contradiction (3 holdout + 4 original false positives).

**Benchmark (label) causes — not engine defects**

- Expected deliverable lists omitted the primary deliverable noun ("website", "app",
  "portal", "site") — inflating apparent precision misses.
- Contradiction fixtures expected confirmed deliverables although the engine correctly
  leaves them unclear (h05/h06/h10).
- Readiness labels defaulted to NEEDS_CLARIFICATION for almost every fixture.

## 2. Root causes of false positives

- Payment conflict rule fired on any negated payment mention (main source: 3 holdout,
  4 original benchmark false-positive contradictions). Fixed.
- Requirements extracted from negated clauses (e.g. "Site" from "don't want … site")
  exist but are classified MISSING/EXCLUDED — not confirmed; noise only.
- Conditional "If"/"When" markers and "Design style: Look/Design" fragments remain
  UNCLEAR non-essential items (noise, but never confirmed).

No confirmed false positives were found after correction.

## 3. Benchmark methodology corrections

- **Equivalent wording recognition**: matching now normalises punctuation/spacing
  (`normalizeText`) in addition to substring/stem matching.
- **Deliverable precision (corrected)**: accepts the primary deliverable noun named in
  the request. Strict label-based precision is still reported alongside.
- **Readiness tolerance explained**: BLOCKED ↔ NEEDS_CLARIFICATION remains tolerated;
  mismatches are READY_FOR_REVIEW vs provisional NEEDS_CLARIFICATION labels.
- Separate datasets are reported separately: original, holdout (development), blind
  (one-shot).

## 4. Engine corrections implemented

| Change | File |
| --- | --- |
| Dedupe key includes title + evidence text; unique candidate ids | `src/lib/analysis/requirements.ts` |
| Payment contradiction requires a non-negated positive payment commitment (clause-aware) | `src/lib/analysis/assessment.ts` |
| DEFERRED disposition does not block readiness | `src/lib/analysis/assessment.ts` |
| Feature vocabulary extended (general nouns) | `src/lib/analysis/rules.ts` |
| Descriptor-qualified titles for generic page/form deliverables | `src/lib/analysis/rules.ts` |
| "Could you …" polite request no longer treated as optional | `src/lib/analysis/rules.ts` |
| `form` added to strong verb-less nouns; `testimonials` etc. retained | `src/lib/analysis/rules.ts` |

## 5. Readiness corrections

- Deferred scope no longer contributes to essential blockers.
- False-positive payment conflicts previously forced BLOCKED; now removed.
- Investigated remaining READY_FOR_REVIEW outcomes: for complete requests (e.g. h02,
  h07, h09, h11) READY_FOR_REVIEW is the defensible outcome; the provisional labels
  expected NEEDS_CLARIFICATION uniformly. No artificial readiness is generated.
- Excluded scope never blocks; unresolved high-severity conflicts still block; missing
  essential decisions remain visible.

## 6. Before-and-after measurements

**Original (20 fixtures):** recall 28/31 (90.3%) unchanged · unsupported 0 →
exclusion 8/14 → **10/14** · contradiction FP 4 → **0** · readiness mismatches
11/20 → 13/20 (two removed-FP fixtures now READY_FOR_REVIEW).

**Holdout (12 fixtures):** recall 16/29 → **22/29 (75.9%)** · strict precision
13/25 → 23/36 (63.9%) · corrected precision **32/36 (88.9%)** · deferred 3/4 → **4/4**
· contradictions FP 3 → **0** (2/2 detected) · readiness mismatches 3/12 → 5/12.

Full table: `artifacts/phase07_5/benchmarks/before-after.md`.

## 7. Local versus Gemini comparison

4 holdout samples run through local, live Gemini (`gemini-3.1-flash-lite`), and hybrid:

| Sample | Expected | Local matched | Hybrid matched | AI quotes verified |
| --- | --- | --- | --- | --- |
| h01-yoga-studio | 2 | 2 | 2 | 4/4 |
| h02-bakery | 4 | 4 | 4 | 4/4 |
| h04-tyre-fitting | 4 | 2 | **4** | 5/5 |
| h09-property-listing | 3 | 3 | 3 | 4/4 |
| **Total** | 13 | 11 (84.6%) | **13 (100%)** | all |

AI latency 1.37–1.68s per request; local 0.5–7.1 ms.

## 8. Hybrid analysis performance

- Hybrid mode merges AI candidates after quote verification; unsupported quotes are
  rejected (`toCandidate` returns null).
- Human approvals are preserved (merge prefers local, existing approvals untouched).
- Readiness is always computed deterministically by the local engine, never by Gemini.
- Local analysis remains the default and fully functional without credentials.

## 9. New blind evaluation results (18 unseen fixtures, run once, engine frozen)

| Metric | Result |
| --- | --- |
| Explicit deliverable recall | 34/55 = 61.8% (target 85% — missed) |
| Deliverable precision (strict) | 38/54 = 70.4% |
| Deliverable precision (primary deliverable accepted) | 52/54 = 96.3% (target 85% — met) |
| Unsupported checklist tasks | 0 (target 0 — met) |
| Exclusion handling accuracy | 11/12 = 91.7% |
| Deferred requirement accuracy | 1/3 = 33.3% |
| Contradiction detection | 2/2, FP 0, missed 0 |
| Readiness correctness | 12/18 = 66.7% (target 90% — missed) |

No tuning was performed after this run. The blind set remains independent.

## 10. Remaining engine limitations

- Recall on unseen wording is still below the 85% target (61.8% blind, 75.9% holdout).
- Deferred detection is weak for phrases like "might add an online shop later"
  ("shop" not in feature vocabulary) and "If possible add testimonials".
- Domain-specific nouns (tyre, fitting time) are not extracted.
- Deliverables inside contradiction statements remain unclear by design (expected by
  some labels as confirmed).
- Some provisional readiness labels disagree with defensible READY_FOR_REVIEW outputs.
- Readiness correctness measured against provisional labels is 66.7% blind.

## 11. Regression test results

- `npm test` — 77 passed, 11 skipped.
- `npx playwright test` — 62 passed, 1 skipped (auth journey remains deferred).
- `npx tsc --noEmit` — pass.
- `npm run lint` — 0 errors, 0 warnings.
- `npm run build` — pass.
- Original benchmark, holdout, blind — all ran successfully.

## 12. Files changed

- `src/lib/analysis/requirements.ts` — dedupe key + unique candidate ids.
- `src/lib/analysis/assessment.ts` — payment conflict positive-commitment check;
  deferred-requirement readiness fix.
- `src/lib/analysis/rules.ts` — vocabulary, descriptor-qualified page/form titles,
  polite-request handling, `form` strong noun.
- `evaluation/evaluate-holdout.ts` — equivalent-wording normalisation and corrected
  precision metric.
- `evaluation/evaluate-blind.ts` — new (blind) evaluator.
- `evaluation/blind/**` — new blind dataset (18 requests, labels, results).
- `evaluation/holdout/results/**`, `evaluation/results/**` — regenerated.
- `package.json` — `evaluate:blind` script.
- `artifacts/phase07_5/**` — evidence (benchmarks, logs, test-results).

## 13. Deployment recommendation

Keep the deployment readiness from Phase 07 (no deployment performed).
Authenticated/live verification remains deferred to Phase 08.
Engine improvements are verified by regression tests; the blind recall shortfall is a
known limitation to report, not a blocker for the guest-mode demonstration.
