import type { Requirement, RequirementClassification, RequirementDisposition } from "@/types";

export interface AnswerInput {
  id: string;
  answer: string;
  relatedRequirementId?: string | null;
  semanticDecisionKey?: string | null;
}

const VAGUE_RE =
  /^(i\s*don'?t\s*know|i\s*do\s*not\s*know|not\s*sure|unsure|maybe|perhaps|will\s*confirm|will\s*check|i'?ll\s*check|i'?ll\s*confirm|tbd|no\s*idea|unknown|not\s*certain|depends|we'?ll\s*see|later|sometime)\b/i;

const STAFF_RE = /\b(staff|manual|manually|approv\w*|reception\w*|human|by phone|by email)\b/i;
const AUTO_RE = /\b(automatic\w*|auto[- ]?confirm\w*|instant|self[- ]?serve)\b/i;
const NEG_RE = /\b(no|not|don'?t|do not|without|never|none|we don'?t want|exclude|skip)\b/i;
const DEFER_RE = /\b(later|next version|future|defer\w*|someday|after launch|phase two|v2)\b/i;

export function isDefinitiveAnswer(answer: string): boolean {
  const a = answer.trim();
  if (!a) return false;
  return !VAGUE_RE.test(a);
}

export function decisionIdForKey(key: string | null | undefined): string | null {
  if (!key) return null;
  if (key === "delivery.deadline") return "dec.deadline";
  if (key === "booking.deposit") return "dec.booking.deposit";
  if (key === "booking.recipient") return "dec.booking.recipient";
  if (key === "booking.availability") return "dec.booking.availability";
  if (key.startsWith("booking.")) return "dec.booking";
  if (key.startsWith("payment.")) return "dec.payment";
  if (key === "authentication.method") return "dec.authentication";
  if (key === "content.owner") return "dec.content";
  if (key === "design.reference") return "dec.design";
  if (key === "contact.submissionDestination") return "dec.contact.recipient";
  if (key === "deliverable.primary") return "dec.deliverable";
  if (key === "ecommerce.checkout") return "dec.ecommerce.checkout";
  if (key === "feature.general") return "dec.feature";
  if (key === "feature.conditional") return "dec.conditional";
  if (key === "landing.page.structure") return "dec.landing.pages";
  if (key.startsWith("exclusion.")) return "dec.exclusion";
  return null;
}

export const QUESTION_TEMPLATES: Record<string, string> = {
  "delivery.deadline": "What is the target delivery date for this project?",
  "booking.method": "Should appointments be confirmed automatically or approved by staff?",
  "booking.recipient": "Who receives and approves appointment requests?",
  "booking.availability": "Where does the real-time appointment availability come from?",
  "booking.deposit": "Are deposits required before booking?",
  "payment.method": "Are online payments required for this project?",
  "payment.provider": "Which payment provider should be used?",
  "authentication.method": "Does the project require user sign-in or accounts?",
  "content.owner": "Who is responsible for providing project content (text, images)?",
  "design.reference": "Are there specific design references or brand guidelines to follow?",
  "contact.submissionDestination": "Where should form submissions be sent (email address or endpoint)?",
  "deliverable.primary": "What is the primary deliverable for this project?",
  "ecommerce.checkout": "Does the site require a shopping cart and checkout process?",
  "landing.page.structure": "How many pages should the landing site include?",
  "feature.conditional": "Is this functionality required for launch or can it be deferred?",
};

export const QUESTION_OPTIONS: Record<string, string[]> = {
  "booking.method": ["Staff approval only", "Automatic confirmation"],
  "booking.deposit": ["Yes, required before booking", "No deposits", "Defer to a later version"],
  "payment.method": ["Yes, online payments required", "No online payments", "Defer to a later version"],
  "authentication.method": ["Yes, accounts required", "No accounts", "Defer to a later version"],
  "deliverable.primary": ["Website", "Landing page", "Web application", "Other"],
  "contact.submissionDestination": [],
  "feature.conditional": ["Required for launch", "Can be deferred"],
};

export function questionReasonFor(key: string | null | undefined, classification: RequirementClassification): string {
  switch (key) {
    case "booking.method":
      return "The confirmation flow determines whether availability checking or staff approval is needed.";
    case "booking.recipient":
      return "Staff approval needs a defined recipient before booking requests can be implemented.";
    case "booking.availability":
      return "Automatic confirmation needs a reliable source of appointment availability.";
    case "delivery.deadline":
      return "A confirmed launch date shapes scheduling and scope prioritisation.";
    case "payment.method":
      return "Payment handling changes security scope and integration effort.";
    default:
      return classification === "MISSING"
        ? "This decision has not been supplied yet."
        : "The client statement is ambiguous or tentative.";
  }
}

function withState(
  r: Requirement,
  classification: RequirementClassification,
  disposition: RequirementDisposition,
): Requirement {
  return {
    ...r,
    classification,
    disposition,
    approved: classification === "CONFIRMED" && disposition === "INCLUDED",
  };
}

interface ResolvedAnswer {
  answer: string;
  decisionId: string;
  semanticDecisionKey?: string | null;
}

function resolveAnswerFor(
  r: Requirement,
  byDecision: Map<string, ResolvedAnswer>,
  byKey: Map<string, ResolvedAnswer>,
  byRequirement: Map<string, ResolvedAnswer>,
): ResolvedAnswer | undefined {
  const key = r.semanticDecisionKey ?? null;
  const decision = decisionIdForKey(key);
  if (key && byKey.has(key)) return byKey.get(key);
  if (decision && byDecision.has(decision)) return byDecision.get(decision);
  return byRequirement.get(r.id);
}

function applyDispositionAnswer(r: Requirement, answer: string): Requirement {
  if (DEFER_RE.test(answer)) return withState(r, "UNCLEAR", "DEFERRED");
  if (NEG_RE.test(answer) && !/\byes\b/i.test(answer.split(/\bno\b/i)[0] ?? "")) {
    return withState(r, "MISSING", "EXCLUDED");
  }
  return withState(r, "CONFIRMED", "INCLUDED");
}

export function applyClarificationAnswers(
  requirements: Requirement[],
  answers: AnswerInput[],
): Requirement[] {
  const definitive = answers.filter((a) => isDefinitiveAnswer(a.answer));
  if (definitive.length === 0) return requirements;

  const byDecision = new Map<string, ResolvedAnswer>();
  const byKey = new Map<string, ResolvedAnswer>();
  const byRequirement = new Map<string, ResolvedAnswer>();
  for (const a of definitive) {
    const resolved: ResolvedAnswer = {
      answer: a.answer.trim(),
      decisionId: a.id,
      semanticDecisionKey: a.semanticDecisionKey ?? null,
    };
    byDecision.set(a.id, resolved);
    if (a.semanticDecisionKey) byKey.set(a.semanticDecisionKey, resolved);
    if (a.relatedRequirementId) byRequirement.set(a.relatedRequirementId, resolved);
  }
  // Alias answers keyed by semantic keys that map to the same decision.
  for (const r of requirements) {
    const key = r.semanticDecisionKey ?? null;
    if (!key) continue;
    if (byKey.has(key)) continue;
    const decision = decisionIdForKey(key);
    if (decision && byDecision.has(decision)) {
      byKey.set(key, byDecision.get(decision)!);
    }
  }

  const bookingAnswer = byDecision.get("dec.booking");
  const staffChosen = bookingAnswer ? STAFF_RE.test(bookingAnswer.answer) : false;
  const autoChosen = bookingAnswer ? AUTO_RE.test(bookingAnswer.answer) && !staffChosen : false;

  return requirements.map((r) => {
    const key = r.semanticDecisionKey ?? null;
    const resolved = resolveAnswerFor(r, byDecision, byKey, byRequirement);
    if (!resolved) return r;
    const effective = resolved.answer;

    if (key === "delivery.deadline") {
      return {
        ...withState(r, "CONFIRMED", "INCLUDED"),
        description: `Confirmed delivery deadline: ${effective}`,
      };
    }

    if (key === "booking.method") {
      if (STAFF_RE.test(effective)) return withState(r, "CONFIRMED", "INCLUDED");
      if (AUTO_RE.test(effective)) return withState(r, "CONFIRMED", "INCLUDED");
      return withState(r, "CONFIRMED", "INCLUDED");
    }
    if (key === "booking.method.staff") {
      return STAFF_RE.test(effective) || autoChosen
        ? STAFF_RE.test(effective)
          ? withState(r, "CONFIRMED", "INCLUDED")
          : withState(r, "MISSING", "EXCLUDED")
        : r;
    }
    if (key === "booking.method.automatic") {
      return AUTO_RE.test(effective) || staffChosen
        ? AUTO_RE.test(effective)
          ? withState(r, "CONFIRMED", "INCLUDED")
          : withState(r, "MISSING", "EXCLUDED")
        : r;
    }
    if (key === "booking.recipient" || key === "booking.availability") {
      return withState(r, "CONFIRMED", "INCLUDED");
    }
    if (key === "booking.deposit" || key === "payment.method" || key === "payment.provider") {
      return applyDispositionAnswer(r, effective);
    }
    if (key && (key.startsWith("payment.") || key === "authentication.method" || key === "ecommerce.checkout")) {
      return applyDispositionAnswer(r, effective);
    }

    // Generic: definitive answer resolves the requirement attached to the question.
    if (r.classification !== "CONFIRMED" || r.disposition === "UNDECIDED") {
      return applyDispositionAnswer(r, effective);
    }
    return r;
  });
}

/**
 * Ensure the follow-up decision that an answer implies exists as an open requirement,
 * so the analysis engine will generate the next question.
 */
export function ensureFollowUpRequirements(
  requirements: Requirement[],
  answers: AnswerInput[],
): Requirement[] {
  const definitive = answers.filter((a) => isDefinitiveAnswer(a.answer));
  if (definitive.length === 0) return requirements;
  const out = [...requirements];
  const hasKey = (k: string) => out.some((r) => r.semanticDecisionKey === k);
  const add = (key: string, title: string, description: string, essential: boolean) => {
    if (hasKey(key)) return;
    out.push({
      id: `req_${key.replace(/\W+/g, "_")}` as Requirement["id"],
      title,
      description,
      category: "General",
      classification: "UNCLEAR",
      disposition: "UNDECIDED",
      originalQuote: null,
      sourceReference: "follow-up decision",
      essential,
      approved: false,
      origin: "manual",
      semanticDecisionKey: key,
      requirementType: "feature",
      responsibility: "open-decision",
    });
  };

  const booking = definitive.find((a) => a.id === "dec.booking");
  if (booking) {
    if (STAFF_RE.test(booking.answer)) {
      add(
        "booking.recipient",
        "Booking request recipient",
        "Staff-approved booking requires a designated request recipient.",
        true,
      );
    } else if (AUTO_RE.test(booking.answer)) {
      add(
        "booking.availability",
        "Booking availability source",
        "Automatic booking requires a real-time availability source.",
        true,
      );
    }
  }

  const paymentAnswer = definitive.find((a) => a.id === "dec.payment");
  const paymentConfirmed = paymentAnswer && !DEFER_RE.test(paymentAnswer.answer) && !NEG_RE.test(paymentAnswer.answer);
  if (paymentConfirmed && !hasKey("payment.provider")) {
    add("payment.provider", "Payment provider", "Online payments require a payment provider decision.", false);
  }
  return out;
}
