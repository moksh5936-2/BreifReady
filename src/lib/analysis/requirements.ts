import {
  ProjectCategory,
  RequirementCandidate,
  RequirementDisposition,
  Rule,
} from "@/types";

function normalizeCategory(category: string | null, input?: string): ProjectCategory {
  const c = (category || "").toLowerCase().trim();
  const map: Record<string, ProjectCategory> = {
    "landing-page": "landing-page",
    "landing page": "landing-page",
    "business-website": "business-website",
    "business website": "business-website",
    "e-commerce-website": "e-commerce-website",
    "ecommerce": "e-commerce-website",
    "e-commerce": "e-commerce-website",
    "appointment-booking-system": "appointment-booking-system",
    "booking": "appointment-booking-system",
    "appointment booking": "appointment-booking-system",
    "enquiry-contact-form": "enquiry-contact-form",
    "contact form": "enquiry-contact-form",
    "enquiry": "enquiry-contact-form",
    "portfolio-website": "portfolio-website",
    "portfolio": "portfolio-website",
    "dashboard-application": "dashboard-application",
    "dashboard": "dashboard-application",
  };
  if (map[c]) return map[c];
  if (input) {
    const low = input.toLowerCase();
    if (/\b(booking|appointment|salon|reserve|reservation|slot|schedule)\b/.test(low)) return "appointment-booking-system";
    if (/\b(shop|store|cart|checkout|product|e-commerce|ecommerce|online store)\b/.test(low)) return "e-commerce-website";
    if (/\b(portfolio|gallery|showcase)\b/.test(low)) return "portfolio-website";
    if (/\b(dashboard|admin panel|reporting)\b/.test(low)) return "dashboard-application";
    if (/\b(contact form|enquiry|inquiry|contact us)\b/.test(low)) return "enquiry-contact-form";
    if (/\b(landing.page|lead|conversion|call to action)\b/.test(low)) return "landing-page";
    if (/\b(business website|company website|corporate site)\b/.test(low)) return "business-website";
  }
  return "unknown";
}

function cleanText(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function extractCandidates(input: string, category: ProjectCategory, rules: Rule[]): RequirementCandidate[] {
  const candidates: RequirementCandidate[] = [];
  const seen = new Set<string>();
  const seenIds = new Set<string>();

  for (const rule of rules) {
    try {
      const matches = rule.match(input, { category, requirements: [], decisions: new Map() });
      for (const m of matches) {
        // Evidence offsets are clause-relative in several extractors, so the dedupe
        // key must include the title and evidence text to avoid collapsing distinct
        // matches that happen to share an offset within different clauses.
        const key = `${m.ruleId}|${m.title}|${m.evidence.map((e) => e.text).join("\u0001")}`;
        if (seen.has(key)) continue;
        seen.add(key);

        let candidateId = `${m.ruleId}_${m.evidence.map((e) => e.start).join("_")}`;
        if (seenIds.has(candidateId)) {
          candidateId = `${candidateId}_${candidates.length}`;
        }
        seenIds.add(candidateId);

        let classification = m.classification;
        if (m.isNegated) classification = "MISSING";
        if (m.isFutureIntention && classification === "CONFIRMED") classification = "UNCLEAR";
        if (m.isOptional && classification === "CONFIRMED") classification = "UNCLEAR";

        let disposition: RequirementDisposition = "UNDECIDED";
        if (m.isNegated) disposition = "EXCLUDED";
        else if (m.isFutureIntention || m.isOptional) disposition = "DEFERRED";
        else if (classification === "CONFIRMED") disposition = "INCLUDED";

        const candidate: RequirementCandidate = {
          id: candidateId,
          type: m.type,
          category: m.category,
          title: cleanText(m.title),
          description: cleanText(m.description),
          classification,
          disposition,
          evidence: m.evidence,
          essential: m.essential,
          origin: "rule",
          ruleId: m.ruleId,
          ambiguityLevel: m.ambiguityLevel,
          isNegated: m.isNegated,
          isFutureIntention: m.isFutureIntention,
          isOptional: m.isOptional,
          isConditional: m.isConditional,
          decisionId: m.decisionId ?? null,
          semanticDecisionKey: m.semanticDecisionKey ?? null,
        };
        candidates.push(candidate);
      }
    } catch {
      // A rule must never break analysis; skip and continue.
    }
  }

  return candidates;
}

export { normalizeCategory, extractCandidates };
