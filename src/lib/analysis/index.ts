import {
  AnalysisInput,
  AnalysisResult,
  ProjectCategory,
  RequirementCandidate,
  Requirement,
  RuleConfig,
  DEFAULT_RULE_CONFIG,
  MAX_REQUEST_SIZE,
} from "@/types";
import { getRules, getRuleById } from "./rules";
import { normalizeCategory, extractCandidates } from "./requirements";
import { buildDependencyGraph } from "./dependencies";
import {
  detectConflicts,
  assessImpacts,
  prioritiseQuestions,
  assessReadiness,
} from "./assessment";
import { compareRequirementSets } from "./scope";

function defaultRuleConfig(): RuleConfig {
  return { enabledRuleIds: new Set(DEFAULT_RULE_CONFIG.enabledRuleIds), maxRequestSize: MAX_REQUEST_SIZE };
}

export function toCandidate(r: Requirement): RequirementCandidate {
  return {
    id: r.id,
    type: "deliverable",
    category: r.category,
    title: r.title,
    description: r.description,
    classification: r.classification,
    evidence: r.originalQuote ? [{ text: r.originalQuote, start: 0, end: r.originalQuote.length, source: r.sourceReference ?? "user" }] : [],
    essential: r.essential,
    disposition: r.disposition ?? "UNDECIDED",
    origin: "manual",
    ruleId: "manual",
    ambiguityLevel: "low",
    isNegated: false,
    isFutureIntention: false,
    isOptional: false,
    isConditional: false,
    decisionId: null,
    semanticDecisionKey: null,
  };
}

function normTitle(t: string): string {
  return t.toLowerCase().replace(/\s+/g, " ").trim();
}

function dedupeCandidates(candidates: RequirementCandidate[]): RequirementCandidate[] {
  const byKey = new Map<string, RequirementCandidate>();
  for (const c of candidates) {
    const key = c.semanticDecisionKey ? `${c.semanticDecisionKey}|${normTitle(c.title)}` : c.id;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, c);
    } else {
      const rank = (x: RequirementCandidate) => (x.classification === "CONFIRMED" ? 2 : x.classification === "UNCLEAR" ? 1 : 0);
      if (rank(c) > rank(existing)) {
        byKey.set(key, c);
      }
    }
  }
  return Array.from(byKey.values());
}

export function analyzeProject(input: AnalysisInput): AnalysisResult {
  if (input.clientRequest.length > input.ruleConfig.maxRequestSize) {
    throw new Error(`Client request exceeds maximum size of ${input.ruleConfig.maxRequestSize} characters.`);
  }

  const category: ProjectCategory = input.category === "unknown" ? normalizeCategory(input.category, input.clientRequest) : input.category;
  const rules = getRules(category).filter((r) => input.ruleConfig.enabledRuleIds.size === 0 || input.ruleConfig.enabledRuleIds.has(r.id));

  const ruleCandidates = extractCandidates(input.clientRequest, category, rules);
  const deduped = dedupeCandidates(ruleCandidates);

  const merged: RequirementCandidate[] = [];
  const existingById = new Map<string, Requirement>();
  for (const r of input.requirements) {
    existingById.set(r.id, r);
  }

  for (const c of deduped) {
    const existing = existingById.get(c.id);
    if (existing) {
      merged.push(toCandidate(existing));
    } else {
      merged.push(c);
    }
  }
  for (const r of input.requirements) {
    if (!deduped.some((c) => c.id === r.id) && !merged.some((m) => m.id === r.id)) {
      merged.push(toCandidate(r));
    }
  }

  const { edges } = buildDependencyGraph(input.clientRequest, merged, input.approvedClarifications);
  const conflicts = detectConflicts(input.clientRequest, merged, rules, input.approvedClarifications);
  const impacts = assessImpacts(merged, conflicts, rules);

  const answeredIds = new Set<string>();
  for (const [id, answer] of input.approvedClarifications) {
    if (answer !== null && answer !== "") answeredIds.add(id);
  }
  const questions = prioritiseQuestions(merged, conflicts, rules, answeredIds);

  const readiness = assessReadiness(merged, conflicts, questions, edges);

  const previousRequirements: Requirement[] = input.previousVersion?.requirements ?? [];
  const scopeChanges = compareRequirementSets(previousRequirements, input.requirements);

  const explanations: Array<{ ruleId: string | null; decisionId: string | null; text: string }> = [];
  for (const r of merged) {
    const rule = r.ruleId ? getRuleById(category, r.ruleId) : undefined;
    if (rule) explanations.push({ ruleId: r.ruleId, decisionId: r.decisionId, text: rule.explanation });
  }

  return {
    requirements: merged,
    evidence: merged.flatMap((r) => r.evidence),
    dependencies: edges,
    conflicts,
    impacts,
    questions,
    scopeChanges,
    readiness,
    explanations,
  };
}

export { normalizeCategory, getRules, getRuleById, defaultRuleConfig };
export { runHybridAnalysis } from "./hybrid";
