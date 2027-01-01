# Independent Holdout Evaluation

12 previously unseen fictional client requests used to check generalisation after the
original benchmark (`evaluation/requests/`).

- `requests/` — raw client requests
- `expected/labels.json` — provisional expected labels (written independently, pending human review)
- `results/` — generated metrics (`holdout-metrics.json`, `holdout-before-after.md`)

Run: `npm run evaluate:holdout`

Rules:
- Do not tune the engine repeatedly against this set and still call it independent.
- Results are reported separately from the original benchmark; never merged into one score.
- Labels are provisional; correct the engine logic, not the labels.
