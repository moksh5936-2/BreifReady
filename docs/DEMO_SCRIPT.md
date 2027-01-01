# BriefReady — 3-Minute Demonstration Script

Runs entirely on the real analysis engine (deterministic local analysis by default).
No mocked screens or hardcoded outcomes. All times are approximate; total ~3 minutes.

## Before you start

```bash
npm run dev
# open http://localhost:3000
```

If Gemini is not configured (or `PUBLIC_AI_ENABLED=false`), always choose
**Local analysis** — the UI clearly labels it as local and the workflow is identical.
The application never presents local analysis as Gemini analysis.

---

## 1. Paste an ambiguous client request — 0:00–0:20

1. On the landing page click **Start a project**.
2. Name: `Salon booking demo`
3. Client request (paste exactly):

> We do not want online payments, but customers must pay a deposit online before booking. Show our services and prices. We need it live ASAP.

4. Click **Continue**.
5. On "How would you like to analyze?" choose **Local analysis** → **Create workspace**.

Expected: workspace opens with requirements extracted, a contradiction flagged, and
readiness **BLOCKED** (score 33).

## 2. Extract and review requirements — 0:20–0:40

Point at the **Requirement editor**:
- `Booking` (Missing), `Services` (Confirmed), `Prices` (Confirmed),
  `Launch deadline` (Unclear), `Payments`/`Deposit` (Missing/excluded).

Hover/show the **Classification summary**: Confirmed / Unclear / Missing counts.

## 3. Display supporting source evidence — 0:40–0:55

Point at the **Source evidence** card (left column). Each evidence item shows the
quoted fragment and `Source: client request` — e.g. `services`, `prices`, `live`,
`deposits`.

## 4. Answer an important clarification — 0:55–1:15

In **Prioritised questions** (right column), answer:
- "What is the target delivery date for this project?" → type `Launch in 6 weeks`
- Click **Answer**

Expected: the question becomes answered and readiness recalculates.

## 5. Show adaptive question recalculation — 1:15–1:35

Open the **Clarifications** tab. Note the question list re-orders by priority after
answering (high → medium), and answered questions show their answer.

## 6. Display a contradiction — 1:35–1:55

Open the **Overview** tab → **Analysis results → Conflicts**:

> "Mandatory online payment conflicts with an explicit statement that payments are not needed."

The conflicting payment requirements remain `Missing` and are **not** approved into the
checklist.

## 7. Resolve it through human input — 1:55–2:15

Open **Clarifications**, answer the conflict question
("Which requirement should take priority?") with `Keep deposits deferred; no online payments`.
Click **Answer**.

Expected: readiness blockers reduce; the conflict no longer blocks once resolved.

## 8. Approve a scope change — 2:15–2:35

Open the **Scope changes** tab and show the scope-change panel. Accept a proposed change
with **Accept** (it becomes `Approved`), or **Reject** to keep the baseline unchanged.
The baseline is not modified until an explicit accept.

## 9. Updated readiness and checklist — 2:35–2:50

Return to **Overview** → **Project readiness**: score and blockers updated.
The **Confirmed deliverables** feed the checklist that appears in the brief.

## 10. Generate the final brief — 2:50–3:00

Click **Open brief editor** (or the `Project brief` tab). On the brief page:

- Sections: Project overview, Confirmed deliverables, requirements, exclusions,
  delivery constraints, outstanding decisions, readiness, deliverables checklist.
- Click a section's copy icon (or **Copy brief**).
- Click **Print brief** for a print/PDF layout (navigation is excluded from print).

---

## Inputs summary

| Step | Exact input |
| --- | --- |
| Request | `We do not want online payments, but customers must pay a deposit online before booking. Show our services and prices. We need it live ASAP.` |
| Analysis mode | Local analysis |
| Clarification 1 | `Launch in 6 weeks` |
| Conflict answer | `Keep deposits deferred; no online payments` |

## Expected behaviour checklist

- [ ] Requirements extracted with evidence quotations.
- [ ] Contradiction visible in Analysis results → Conflicts.
- [ ] Payment/deposit requirements stay unapproved.
- [ ] Answering a question recalculates readiness.
- [ ] Scope changes require explicit Accept/Reject.
- [ ] Brief sections populate from approved state.
- [ ] Copy and Print both work.

## Local-analysis fallback

If Gemini is configured but fails (timeout/invalid response), the app falls back to
local analysis and shows that clearly. With no Gemini credentials, AI-assisted is
disabled; select Local analysis. The guest workflow never requires network access.
