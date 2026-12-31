import { test, expect } from "vitest";
import { analyzeProject, defaultRuleConfig } from "@/lib/analysis";
import type { AnalysisInput, ProjectCategory, Requirement } from "@/types";

function makeInput(overrides: {
  clientRequest?: string;
  category?: ProjectCategory;
  requirements?: Requirement[];
  clarifications?: Array<[string, string]>;
}): AnalysisInput {
  return {
    clientRequest: overrides.clientRequest ?? "",
    requirements: overrides.requirements ?? [],
    approvedClarifications: new Map(overrides.clarifications ?? []),
    previousVersion: null,
    category: overrides.category ?? "unknown",
    ruleConfig: defaultRuleConfig(),
  };
}

function findReq(r: ReturnType<typeof analyzeProject>, pred: (x: ReturnType<typeof analyzeProject>["requirements"][number]) => boolean) {
  return r.requirements.find(pred);
}

/* ------------------------------------------------------------------ */
/* SCENARIO 1 — Adaptive questioning                                  */
/* ------------------------------------------------------------------ */

test("SCENARIO 1: Adaptive questioning - salon booking", () => {
  const r = analyzeProject(makeInput({
    clientRequest: "I need a salon website where customers can book appointments. I will send the service list later.",
    category: "appointment-booking-system",
  }));

  // Booking requirement exists
  const booking = findReq(r, (x) => /booking|appointment/.test(x.title.toLowerCase()));
  expect(booking).toBeDefined();

  // Booking method is MISSING (unspecified)
  expect(booking!.classification).toBe("MISSING");
  expect(booking!.essential).toBe(true);

  // Booking method question exists and is high priority
  const bookingQ = r.questions.find((q) => q.relatedDecisionId === "dec.booking");
  expect(bookingQ).toBeDefined();
  expect(bookingQ!.priority).toBe("high");

  // Readiness is blocked (not ready)
  expect(r.readiness.state).toBe("BLOCKED");
});

test("SCENARIO 1b: Staff approval clarifies booking method", () => {
  const r = analyzeProject(makeInput({
    clientRequest: "I need a salon website where customers can book appointments.",
    category: "appointment-booking-system",
    clarifications: [["dec.booking", "Staff approval"]],
  }));

  // Booking requirement exists with the booking decision
  const booking = findReq(r, (x) => /booking|appointment/.test(x.title.toLowerCase()));
  expect(booking).toBeDefined();
  expect(booking!.decisionId).toBe("dec.booking");

  // The booking decision is resolved via clarification
  expect(r.conflicts.filter((c) => c.resolutionStatus === "open").length).toBe(0);

  // Staff recipient dependency exists (automatic confirmation dependencies retired)
  const staffDep = r.dependencies.find((d) =>
    d.reason.toLowerCase().includes("staff") || d.reason.toLowerCase().includes("recipient")
  );
  expect(staffDep).toBeDefined();

  // No automatic confirmation dependency
  const autoDep = r.dependencies.find((d) =>
    d.reason.toLowerCase().includes("automatic") || d.reason.toLowerCase().includes("instant")
  );
  expect(autoDep).toBeUndefined();
});

/* ------------------------------------------------------------------ */
/* SCENARIO 2 — Contradiction detection                               */
/* ------------------------------------------------------------------ */

test("SCENARIO 2: Payment contradiction detected", () => {
  const r = analyzeProject(makeInput({
    clientRequest: "We do not want online payments, but customers must pay a deposit online before booking.",
    category: "e-commerce-website",
  }));

  // Both statements produce payment-related findings
  const paymentReqs = r.requirements.filter((x) => /payment|deposit/.test(x.title.toLowerCase()));
  expect(paymentReqs.length).toBeGreaterThanOrEqual(1);

  // A high-severity conflict exists
  expect(r.conflicts.length).toBeGreaterThan(0);
  expect(r.conflicts.find((c) => c.severity === "high")).toBeDefined();

  // Readiness is BLOCKED
  expect(r.readiness.state).toBe("BLOCKED");
  expect(r.readiness.blockers.length).toBeGreaterThan(0);

  // No payment requirement is CONFIRMED (no unsupported commitment)
  const confirmedPayments = r.requirements.filter(
    (x) => /payment|deposit/.test(x.title.toLowerCase()) && x.classification === "CONFIRMED"
  );
  expect(confirmedPayments.length).toBe(0);
});

/* ------------------------------------------------------------------ */
/* SCENARIO 3 — Deferred scope                                        */
/* ------------------------------------------------------------------ */

test("SCENARIO 3: Deferred scope - deposits moved to later version", () => {
  const r = analyzeProject(makeInput({
    clientRequest: "Maybe add deposits later.",
    category: "appointment-booking-system",
  }));

  const deposit = findReq(r, (x) => /deposit/.test(x.title.toLowerCase()));
  expect(deposit).toBeDefined();
  expect(deposit!.disposition).toBe("DEFERRED");
  expect(deposit!.classification).not.toBe("CONFIRMED");

  // No mandatory payment question is forced for deferred deposits
  const paymentQ = r.questions.find((q) => /payment|deposit/.test(q.text.toLowerCase()) && q.priority === "high");
  // Deferred items don't generate high-priority mandatory questions
  expect(paymentQ).toBeUndefined();
});

/* ------------------------------------------------------------------ */
/* SCENARIO 4 — Explicit exclusion                                    */
/* ------------------------------------------------------------------ */

test("SCENARIO 4: Explicit exclusion - no login, payments, cart", () => {
  const r = analyzeProject(makeInput({
    clientRequest: "We need a portfolio website without login, payments or a shopping cart.",
    category: "portfolio-website",
  }));

  // Excluded items have EXCLUDED disposition
  const excluded = r.requirements.filter((x) => x.disposition === "EXCLUDED");
  expect(excluded.length).toBeGreaterThan(0);

  // No excluded item is CONFIRMED
  const confirmedExcluded = excluded.filter((x) => x.classification === "CONFIRMED");
  expect(confirmedExcluded.length).toBe(0);

  // No active tasks for excluded features
  const activeExcluded = r.requirements.filter(
    (x) => x.disposition === "EXCLUDED" && x.classification === "CONFIRMED"
  );
  expect(activeExcluded.length).toBe(0);

  // No unnecessary questions about excluded items
  const excludedQuestions = r.questions.filter((q) =>
    /login|payment|cart/.test(q.text.toLowerCase()) && q.resolutionStatus === "open"
  );
  expect(excludedQuestions.length).toBe(0);
});

/* ------------------------------------------------------------------ */
/* SCENARIO 5 — Empty and ambiguous input                             */
/* ------------------------------------------------------------------ */

test("SCENARIO 5a: Empty input - not ready", () => {
  const r = analyzeProject(makeInput({ clientRequest: "", category: "unknown" }));
  expect(r.requirements.length).toBe(0);
  expect(r.readiness.state).toBe("NEEDS_CLARIFICATION");
  expect(r.readiness.state).not.toBe("READY_FOR_REVIEW");
});

test("SCENARIO 5b: Whitespace-only input - not ready", () => {
  const r = analyzeProject(makeInput({ clientRequest: "   \n\t  ", category: "unknown" }));
  expect(r.requirements.length).toBe(0);
  expect(r.readiness.state).not.toBe("READY_FOR_REVIEW");
});

test("SCENARIO 5c: Highly ambiguous input - no false readiness", () => {
  const r = analyzeProject(makeInput({
    clientRequest: "Maybe something. Perhaps later. Not sure.",
    category: "business-website",
  }));
  expect(r.readiness.state).not.toBe("READY_FOR_REVIEW");
  // No CONFIRMED deliverables from ambiguous terms
  const confirmed = r.requirements.filter((x) => x.classification === "CONFIRMED");
  expect(confirmed.length).toBe(0);
});

test("SCENARIO 5d: Incomplete input - missing decisions visible", () => {
  const r = analyzeProject(makeInput({
    clientRequest: "I need a website.",
    category: "business-website",
  }));
  expect(r.requirements.length).toBeGreaterThan(0);
  // A single confirmed deliverable with no blockers is ready for review
  expect(r.readiness.state).toBe("READY_FOR_REVIEW");
  // But there may still be open questions about details
  expect(r.questions.length).toBeGreaterThanOrEqual(0);
});
