import {
  ScopeChangeRecord,
  Requirement,
} from "@/types";

function norm(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function keyOf(r: Requirement): string {
  return norm(r.title);
}

export function compareRequirementSets(
  previous: Requirement[],
  proposed: Requirement[]
): ScopeChangeRecord[] {
  const changes: ScopeChangeRecord[] = [];
  let counter = 0;

  const prevByKey = new Map<string, Requirement>();
  for (const r of previous) prevByKey.set(keyOf(r), r);
  const proposedByKey = new Map<string, Requirement>();
  for (const r of proposed) proposedByKey.set(keyOf(r), r);

  const seen = new Set<string>();

  for (const [key, prev] of prevByKey) {
    seen.add(key);
    const prop = proposedByKey.get(key);
    if (!prop) {
      changes.push({
        id: `scope_${counter++}`,
        type: "REMOVED",
        previousValue: prev.title,
        proposedValue: null,
        affectedRequirementIds: [prev.id],
        potentialImpact: prev.essential ? "HIGH" : "MEDIUM",
        supportingEvidence: prev.originalQuote ? [prev.originalQuote] : [],
        approved: false,
      });
    } else {
      const titleChanged = norm(prev.title) !== norm(prop.title);
      const descChanged = norm(prev.description) !== norm(prop.description);
      const classChanged = prev.classification !== prop.classification;
      if (titleChanged || descChanged) {
        changes.push({
          id: `scope_${counter++}`,
          type: "MODIFIED",
          previousValue: prev.title,
          proposedValue: prop.title,
          affectedRequirementIds: [prop.id],
          potentialImpact: prop.essential ? "HIGH" : "MEDIUM",
          supportingEvidence: prop.originalQuote ? [prop.originalQuote] : [],
          approved: false,
        });
      } else if (classChanged) {
        changes.push({
          id: `scope_${counter++}`,
          type: "RECLASSIFIED",
          previousValue: prev.classification,
          proposedValue: prop.classification,
          affectedRequirementIds: [prop.id],
          potentialImpact: "MEDIUM",
          supportingEvidence: [],
          approved: false,
        });
      } else {
        changes.push({
          id: `scope_${counter++}`,
          type: "CONFIRMED",
          previousValue: prev.title,
          proposedValue: prop.title,
          affectedRequirementIds: [prop.id],
          potentialImpact: "LOW",
          supportingEvidence: [],
          approved: true,
        });
      }
    }
  }

  for (const [key, prop] of proposedByKey) {
    if (seen.has(key)) continue;
    changes.push({
      id: `scope_${counter++}`,
      type: "ADDED",
      previousValue: null,
      proposedValue: prop.title,
      affectedRequirementIds: [prop.id],
      potentialImpact: prop.essential ? "HIGH" : "MEDIUM",
      supportingEvidence: prop.originalQuote ? [prop.originalQuote] : [],
      approved: false,
    });
  }

  return changes;
}
