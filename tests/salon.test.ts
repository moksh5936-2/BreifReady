import { it, expect } from "vitest";
import { analyzeProject, defaultRuleConfig } from "@/lib/analysis";
import type { AnalysisInput, ProjectCategory } from "@/types";

function mk(cr: string): AnalysisInput {
  return { clientRequest: cr, requirements: [], approvedClarifications: new Map(), previousVersion: null, category: "unknown" as ProjectCategory, ruleConfig: defaultRuleConfig() };
}

it("salon booking corrections", () => {
  const input = "Build a simple booking page for my salon. Show our services and prices. I'll send the photos. We need it live ASAP. Maybe take deposits later.";
  const r = analyzeProject(mk(input));
  const titles = r.requirements.map((q) => q.title);
  console.log("TITLES:", titles);
  // Both services and prices preserved
  expect(titles.some((t) => t === "Services")).toBe(true);
  expect(titles.some((t) => t === "Prices")).toBe(true);
  // Booking method decision present and MISSING essential
  const booking = r.requirements.find((q) => q.semanticDecisionKey === "booking.method");
  expect(booking).toBeDefined();
  expect(booking!.classification).toBe("MISSING");
  expect(booking!.essential).toBe(true);
  // Deferred deposits: not essential, no launch payment question forced
  const deposit = r.requirements.find((q) => /deposit/.test(q.title.toLowerCase()));
  expect(deposit!.isFutureIntention).toBe(true);
  expect(deposit!.essential).toBe(false);
  // Questions: booking method should be prioritised (high)
  const bookingQ = r.questions.find((q) => q.relatedDecisionId === "dec.booking");
  expect(bookingQ).toBeDefined();
  expect(bookingQ!.priority).toBe("high");
  // Readiness blocked with dynamic reason
  expect(r.readiness.state).toBe("BLOCKED");
  expect(r.readiness.factors.some((f) => /booking confirmation method/i.test(f) || /deadline/i.test(f))).toBe(true);
  expect(r.readiness.blockers.length).toBeGreaterThan(0);
  expect(typeof r.readiness.score).toBe("number");
});
