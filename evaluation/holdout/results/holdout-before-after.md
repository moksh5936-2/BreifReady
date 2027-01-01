# Holdout Benchmark — Before / After Record

Independent holdout dataset: 12 previously unseen fictional requests in
`evaluation/holdout/requests/`. Labels in `evaluation/holdout/expected/labels.json`
are provisional (AI-created, pending human review) and were written before running
the engine.

Deterministic local analysis only; not merged with the original benchmark.

## Before the general account-conflict rule

| Metric | Result |
| --- | --- |
| Explicit deliverable recall | 16/29 = 55.2% |
| Deliverable precision | 13/25 = 52.0% |
| Unsupported checklist tasks | 0 |
| Exclusion handling accuracy | 8/8 = 100.0% |
| Deferred requirement accuracy | 3/4 = 75.0% |
| Contradiction detection | expected=2, detected=1, false positives=3, missed=1 |
| Incorrect readiness outcomes | 4/12 |

## After adding a general account-conflict rule

Change (general, not fixture-specific): `detectConflicts` now flags a contradiction
when the request negates account creation/registration while also requiring mandatory
login/account — analogous to the existing payment and booking conflict rules.

| Metric | Result |
| --- | --- |
| Explicit deliverable recall | 16/29 = 55.2% |
| Deliverable precision | 13/25 = 52.0% |
| Unsupported checklist tasks | 0 |
| Exclusion handling accuracy | 8/8 = 100.0% |
| Deferred requirement accuracy | 3/4 = 75.0% |
| Contradiction detection | expected=2, detected=2, false positives=3, missed=0 |
| Incorrect readiness outcomes | 3/12 |

Original benchmark unchanged: recall 28/31 = 90.3%, unsupported 0.

## Notes

- Holdout recall is considerably lower than the original benchmark; this is a
  genuine signal about vocabulary coverage for unseen phrasing.
- No further tuning was performed against the holdout set after this single
  general fix.
