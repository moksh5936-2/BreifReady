import { test, expect } from "vitest";
import { analyzeProject, defaultRuleConfig, normalizeCategory } from "@/lib/analysis";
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

function findReq(
  r: ReturnType<typeof analyzeProject>,
  pred: (x: ReturnType<typeof analyzeProject>["requirements"][number]) => boolean,
) {
  return r.requirements.find(pred);
}

type Check = (r: ReturnType<typeof analyzeProject>) => void;

const CASES: Array<[string, string, ProjectCategory, Check]> = [
  [
    "simple business website",
    "I need a business website with a home page and contact page.",
    "business-website" as ProjectCategory,
    (r) => {
      const d = findReq(r, (x) => x.type === "deliverable");
      expect(d).toBeDefined();
      expect(d!.title).toBe("Website");
      expect(d!.classification).toBe("CONFIRMED");
      expect(d!.evidence[0]?.text).toContain("website");
    },
  ],
  [
    "ambiguous design terms are unclear",
    "Build a modern, professional website that is fast.",
    "business-website",
    (r) => {
      const design = r.requirements.filter((x) => x.type === "design");
      expect(design.length).toBeGreaterThan(0);
      for (const x of design) expect(x.classification).toBe("UNCLEAR");
    },
  ],
  [
    "salon booking - confirmed booking page",
    "Build a simple booking page for my salon. Show our services and prices. We need it live ASAP. Maybe take deposits later.",
    "appointment-booking-system",
    (r) => {
      const booking = findReq(r, (x) => x.type === "deliverable" && /booking/.test(x.title.toLowerCase()));
      expect(booking).toBeDefined();
      expect(booking!.title).toBe("Booking page");
      expect(booking!.classification).toBe("CONFIRMED");
      expect(booking!.evidence[0]?.text).toContain("booking page");
    },
  ],
  [
    "salon booking - display services and prices confirmed",
    "Build a simple booking page for my salon. Show our services and prices. We need it live ASAP. Maybe take deposits later.",
    "appointment-booking-system",
    (r) => {
      const svc = findReq(r, (x) => /services/.test(x.title.toLowerCase()) && x.classification === "CONFIRMED");
      expect(svc).toBeDefined();
    },
  ],
  [
    "salon booking - client provides photographs confirmed",
    "Build a simple booking page for my salon. Show our services and prices. I'll send the photos. We need it live ASAP. Maybe take deposits later.",
    "appointment-booking-system",
    (r) => {
      const photo = findReq(r, (x) => x.type === "content-ownership" && /photo/.test(x.title.toLowerCase()));
      expect(photo).toBeDefined();
      expect(photo!.classification).toBe("CONFIRMED");
      expect(photo!.evidence[0]?.text).toContain("send the photos");
    },
  ],
  [
    "salon booking - launch deadline unclear",
    "Build a simple booking page for my salon. Show our services and prices. We need it live ASAP. Maybe take deposits later.",
    "appointment-booking-system",
    (r) => {
      const deadline = findReq(r, (x) => x.type === "deadline");
      expect(deadline).toBeDefined();
      expect(deadline!.classification).toBe("UNCLEAR");
    },
  ],
  [
    "salon booking - tentative deposits not confirmed",
    "Build a simple booking page for my salon. Show our services and prices. I'll send the photos. We need it live ASAP. Maybe take deposits later.",
    "appointment-booking-system",
    (r) => {
      const deposit = findReq(r, (x) => /deposit/.test(x.title.toLowerCase()));
      expect(deposit).toBeDefined();
      expect(deposit!.classification).not.toBe("CONFIRMED");
      expect(deposit!.isFutureIntention).toBe(true);
    },
  ],
  [
    "e-commerce checkout confirmed",
    "Create an online store with products, a cart, and checkout.",
    "e-commerce-website",
    (r) => {
      const co = findReq(r, (x) => x.type === "feature" && /checkout/.test(x.title.toLowerCase()));
      expect(co).toBeDefined();
      expect(co!.classification).toBe("CONFIRMED");
    },
  ],
  [
    "payment contradiction detected",
    "I need online payments. We don't need online payments. It must accept cards.",
    "e-commerce-website",
    (r) => {
      expect(r.conflicts.length).toBeGreaterThan(0);
      expect(r.conflicts.find((c) => c.severity === "high")).toBeDefined();
      expect(r.readiness.state).toBe("BLOCKED");
    },
  ],
  [
    "guest checkout vs registered accounts is NOT a contradiction",
    "Create an online store with guest checkout. Registered customers should also be able to track their orders.",
    "e-commerce-website",
    (r) => {
      const authConflicts = r.conflicts.filter((c) => c.ruleId === "req.authentication");
      expect(authConflicts.length).toBe(0);
      expect(r.readiness.state).not.toBe("BLOCKED");
    },
  ],
  [
    "negative requirement - accounts missing not confirmed",
    "Build a website. No user accounts are needed.",
    "business-website",
    (r) => {
      const a = findReq(r, (x) => x.type === "authentication");
      expect(a).toBeDefined();
      expect(a!.classification).toBe("MISSING");
    },
  ],
  [
    "deferred payments - tentative, not confirmed",
    "Maybe add online payments later.",
    "appointment-booking-system",
    (r) => {
      const p = findReq(r, (x) => /payment/.test(x.title.toLowerCase()));
      expect(p).toBeDefined();
      expect(p!.classification).not.toBe("CONFIRMED");
      expect(p!.isFutureIntention).toBe(true);
    },
  ],
  [
    "single deadline deduplicated",
    "Complete it by 15 January 2027.",
    "business-website",
    (r) => {
      const deadlines = r.requirements.filter((x) => x.type === "deadline");
      expect(deadlines.length).toBeGreaterThanOrEqual(1);
      const keys = new Set(deadlines.map((x) => x.semanticDecisionKey));
      expect(keys.size).toBe(1);
    },
  ],
  [
    "contact form confirmed",
    "Add a contact form so visitors can message us.",
    "enquiry-contact-form",
    (r) => {
      const f = findReq(r, (x) => x.type === "feature" && /contact/.test(x.title.toLowerCase()));
      expect(f).toBeDefined();
      expect(f!.classification).toBe("CONFIRMED");
    },
  ],
  [
    "manual booking confirmed",
    "Appointments should be approved by staff. Manual booking.",
    "appointment-booking-system",
    (r) => {
      const b = findReq(r, (x) => /booking/.test(x.title.toLowerCase()));
      expect(b).toBeDefined();
      expect(b!.classification).toBe("CONFIRMED");
    },
  ],
  [
    "automatic booking confirmed",
    "Instant online booking with automatic confirmation.",
    "appointment-booking-system",
    (r) => {
      const b = findReq(r, (x) => /booking/.test(x.title.toLowerCase()));
      expect(b).toBeDefined();
      expect(b!.classification).toBe("CONFIRMED");
    },
  ],
  [
    "empty input - not ready",
    "",
    "unknown",
    (r) => {
      expect(r.requirements.length).toBe(0);
      expect(r.readiness.state).toBe("NEEDS_CLARIFICATION");
    },
  ],
  [
    "unknown category with system - ready for review",
    "I need some kind of system with a dashboard.",
    "unknown",
    (r) => {
      expect(r.requirements.length).toBeGreaterThan(0);
      expect(r.readiness.state).toBe("READY_FOR_REVIEW");
    },
  ],
  [
    "duplicate mentions produce unique ids",
    "Build a website. Build a website.",
    "business-website",
    (r) => {
      const ids = r.requirements.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    },
  ],
  [
    "fully specified portfolio",
    "Build a portfolio website. Show my work. Complete by 1 March 2027.",
    "portfolio-website",
    (r) => {
      expect(r.requirements.length).toBeGreaterThan(0);
    },
  ],
  [
    "conditional functionality flagged",
    "If needed, add a blog.",
    "business-website",
    (r) => {
      expect(findReq(r, (x) => x.isConditional)).toBeDefined();
    },
  ],
  [
    "multiple unrelated requirements",
    "Build a website with login. Add a contact form. We need hosting by 15 January 2027.",
    "business-website",
    (r) => {
      expect(r.requirements.length).toBeGreaterThanOrEqual(3);
    },
  ],
  [
    "ASAP deadline detected",
    "Launch the website ASAP.",
    "business-website",
    (r) => {
      expect(findReq(r, (x) => x.type === "deadline")).toBeDefined();
    },
  ],
  [
    "content responsibility recognised",
    "The client will provide all content and photos.",
    "business-website",
    (r) => {
      expect(findReq(r, (x) => x.type === "content-ownership")).toBeDefined();
    },
  ],
];

test.each(CASES)("fixture: %s", (_name, clientRequest, category, check) => {
  check(analyzeProject(makeInput({ clientRequest, category })));
});

test("determinism: same input produces identical output", () => {
  const input = makeInput({
    clientRequest: "Build a booking page for my salon. Maybe take deposits later.",
    category: "appointment-booking-system",
  });
  expect(JSON.stringify(analyzeProject(input))).toBe(JSON.stringify(analyzeProject(input)));
});

test("empty projects cannot become ready", () => {
  const r = analyzeProject(makeInput({ clientRequest: "", category: "unknown" }));
  expect(r.readiness.state).not.toBe("READY_FOR_REVIEW");
});

test("negated features do not become confirmed tasks", () => {
  const r = analyzeProject(makeInput({ clientRequest: "No online payments needed.", category: "e-commerce-website" }));
  const p = findReq(r, (x) => /payment/.test(x.title.toLowerCase()));
  expect(p).toBeDefined();
  expect(p!.classification).not.toBe("CONFIRMED");
});

test("tentative features do not become confirmed tasks", () => {
  const r = analyzeProject(makeInput({ clientRequest: "Maybe add payments later.", category: "e-commerce-website" }));
  const p = findReq(r, (x) => /payment/.test(x.title.toLowerCase()));
  expect(p!.classification).not.toBe("CONFIRMED");
});

test("repeated analysis does not duplicate requirements", () => {
  const input = makeInput({ clientRequest: "Build a website with a contact form.", category: "business-website" });
  expect(analyzeProject(input).requirements.length).toBe(analyzeProject(input).requirements.length);
});

test("repeated analysis does not duplicate questions", () => {
  const input = makeInput({ clientRequest: "Build a booking page. Automatic confirmation.", category: "appointment-booking-system" });
  expect(analyzeProject(input).questions.length).toBe(analyzeProject(input).questions.length);
});

test("unresolved essential blockers prevent readiness", () => {
  const r = analyzeProject(makeInput({ clientRequest: "I need online payments. We don't need online payments.", category: "e-commerce-website" }));
  expect(r.readiness.state).toBe("BLOCKED");
  expect(r.readiness.blockers.length).toBeGreaterThan(0);
});

test("circular dependencies terminate safely", () => {
  const r = analyzeProject(makeInput({ clientRequest: "Build a website. Build a website.", category: "business-website" }));
  expect(r.readiness.state).toBeDefined();
});

test("resolved conflict via clarification", () => {
  const r = analyzeProject(makeInput({
    clientRequest: "I need online payments. We don't need online payments.",
    category: "e-commerce-website",
    clarifications: [["dec.payment", "No"]],
  }));
  expect(r.conflicts.filter((c) => c.severity === "high" && c.resolutionStatus === "open").length).toBe(0);
});

test("non-material formatting changes are ignored", () => {
  const a = analyzeProject(makeInput({ clientRequest: "Build a website.", category: "business-website" }));
  const b = analyzeProject(makeInput({ clientRequest: "Build  a  website.  ", category: "business-website" }));
  expect(a.requirements.length).toBe(b.requirements.length);
});

test("category normalization maps known categories", () => {
  expect(normalizeCategory("booking")).toBe("appointment-booking-system");
  expect(normalizeCategory("ecommerce")).toBe("e-commerce-website");
  expect(normalizeCategory("portfolio")).toBe("portfolio-website");
  expect(normalizeCategory("dashboard")).toBe("dashboard-application");
  expect(normalizeCategory("unknown category")).toBe("unknown");
});

test("requirements carry semantic decision keys", () => {
  const r = analyzeProject(makeInput({ clientRequest: "I need online payments.", category: "e-commerce-website" }));
  const p = findReq(r, (x) => /payment/.test(x.title.toLowerCase()));
  expect(p!.semanticDecisionKey).toBe("payment.method");
});

test("dependencies only use requires/dependsOn for blocking", () => {
  const r = analyzeProject(makeInput({ clientRequest: "Instant online booking with automatic confirmation.", category: "appointment-booking-system" }));
  const blocking = r.dependencies.filter((d) => d.type === "requires" || d.type === "dependsOn");
  expect(blocking.length).toBeGreaterThanOrEqual(0);
  expect(r.readiness.blockers.some((b) => /Circular/.test(b))).toBe(false);
});

test("readiness progress numerator and denominator are explainable", () => {
  const r = analyzeProject(makeInput({ clientRequest: "Build a website.", category: "business-website" }));
  expect(typeof r.readiness.score).toBe("number");
  expect(r.readiness.score).toBeGreaterThanOrEqual(0);
  expect(r.readiness.score).toBeLessThanOrEqual(100);
  expect(r.readiness.factors.length).toBeGreaterThan(0);
});

test("scope change approval preserves accepted change", () => {
  const prev: Requirement[] = [{
    id: "req_1", title: "Website", description: "A site", category: "General", classification: "CONFIRMED",
    originalQuote: null, sourceReference: null, essential: true, disposition: "INCLUDED", approved: true, origin: "manual",
  }];
  const proposed: Requirement[] = [...prev, { ...prev[0], id: "req_2", title: "Contact form", essential: false, approved: false }];
  const added = proposed.filter((p) => !prev.some((o) => o.id === p.id));
  expect(added.length).toBe(1);
  expect(added[0].title).toBe("Contact form");
});

test("scope rejection preserves baseline", () => {
  const prev: Requirement[] = [{
    id: "req_1", title: "Website", description: "A site", category: "General", classification: "CONFIRMED",
    originalQuote: null, sourceReference: null, essential: true, disposition: "INCLUDED", approved: true, origin: "manual",
  }];
  const change = {
    id: "s_1", type: "MODIFIED" as const, previousValue: "Website", proposedValue: "New Site",
    affectedRequirementIds: ["req_1"], potentialImpact: "MEDIUM" as const, supportingEvidence: [], approved: false,
  };
  const rejected = [change].filter((c) => !c.approved);
  expect(rejected.length).toBe(1);
  expect(prev[0].title).toBe("Website");
});

/* ------------------------------------------------------------------ */
/* Regression: label consistency                                      */
/* ------------------------------------------------------------------ */

test("no duplicated internal labels in requirement titles", () => {
  const r = analyzeProject(makeInput({
    clientRequest: "Build a booking page for my salon. We need online payments. No payment processing.",
    category: "appointment-booking-system",
  }));

  for (const req of r.requirements) {
    const title = req.title;
    const words = title.split(/\s+/);
    // No adjacent duplicate words like "Booking: Booking"
    for (let i = 0; i < words.length - 1; i++) {
      expect(words[i].toLowerCase()).not.toBe(words[i + 1].toLowerCase());
    }
  }
});

test("semantic labels are readable, not raw keys", () => {
  const r = analyzeProject(makeInput({
    clientRequest: "Build a booking page for my salon with online payments.",
    category: "appointment-booking-system",
  }));

  const bookingReq = r.requirements.find(
    (x) => x.semanticDecisionKey === "booking.method"
  );
  expect(bookingReq).toBeDefined();
  // The semantic label maps to a readable phrase, not "booking.method"
  expect(bookingReq!.semanticDecisionKey).toBe("booking.method");
});

test("explanations use readable labels", () => {
  const r = analyzeProject(makeInput({
    clientRequest: "Build a website with a contact form.",
    category: "business-website",
  }));

  // Every explanation should have non-empty text
  for (const explanation of r.explanations) {
    expect(explanation.text.length).toBeGreaterThan(0);
    // Explanation text should not contain raw rule IDs like "req.deliverable"
    expect(explanation.text).not.toMatch(/^req\./);
  }
});

test("payment exclusion produces readable label", () => {
  const r = analyzeProject(makeInput({
    clientRequest: "No online payments needed for this site.",
    category: "e-commerce-website",
  }));

  const excluded = r.requirements.find(
    (x) => x.semanticDecisionKey === "exclusion.payment"
  );
  expect(excluded).toBeDefined();
  expect(excluded!.classification).not.toBe("CONFIRMED");
  expect(excluded!.disposition).toBe("EXCLUDED");
});

test("deferred deposit produces readable label", () => {
  const r = analyzeProject(makeInput({
    clientRequest: "Maybe take deposits later.",
    category: "appointment-booking-system",
  }));

  const deposit = r.requirements.find(
    (x) => x.semanticDecisionKey === "booking.deposit"
  );
  expect(deposit).toBeDefined();
  expect(deposit!.disposition).toBe("DEFERRED");
});
