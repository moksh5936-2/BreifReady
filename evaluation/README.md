# BriefReady Evaluation

This directory contains the offline evaluation harness for the BriefReady analysis engine.

## Structure

- `requests/` — 20 fictional client requests (`<number>-<slug>.txt`)
- `expected/` — expected outcomes (`expected-results.md`) and structured provisional
  labels (`labels.json`)
- `results/` — generated outputs (`evaluation-results.json`, `benchmark-metrics.json`,
  `benchmark-before-after.md`)
- `HUMAN_REVIEW_WORKSHEET.md` — per-member review worksheet for the provisional labels

## Running

```bash
npm run evaluate
```

This runs the deterministic local analysis engine against all 20 fixtures and writes
metrics to `results/`.

## Expected labels are provisional

The expected labels were created independently from the engine output, but are
AI-created and pending human review by both team members. Do not edit labels to make
metrics pass — correct the engine logic instead.

## Metrics

1. Explicit deliverable recall — matched / expected deliverables
2. Unsupported checklist tasks — confirmed deliverables without source evidence
3. Contradiction detection — expected, detected, false positives, missed
4. Exclusion handling accuracy — matched / expected exclusions
5. Deferred scope handling accuracy — matched / expected deferrals
6. Scope change classification accuracy — N/A for static fixtures
7. Incorrect readiness outcomes — mismatched / total

Deterministic local results are reported separately from any live AI-assisted runs.
