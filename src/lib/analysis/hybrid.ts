import {
  AnalysisInput,
  AnalysisResult,
  Requirement,
  RequirementCandidate,
  RequirementClassification,
  RequirementDisposition,
} from "@/types";
import { analyzeProject, toCandidate as toRequirementCandidate } from "./index";
import type { GeminiCandidate } from "@/lib/ai/gemini";

const MODALITY_CLASSIFICATION: Record<string, RequirementClassification> = {
  explicit: "CONFIRMED",
  excluded: "MISSING",
  optional: "UNCLEAR",
  conditional: "UNCLEAR",
  deferred: "UNCLEAR",
  uncertain: "UNCLEAR",
};

const MODALITY_DISPOSITION: Record<string, RequirementDisposition> = {
  explicit: "INCLUDED",
  excluded: "EXCLUDED",
  optional: "DEFERRED",
  conditional: "UNDECIDED",
  deferred: "DEFERRED",
  uncertain: "UNDECIDED",
};

function modalityFlags(modality: string): {
  isNegated: boolean;
  isFutureIntention: boolean;
  isOptional: boolean;
  isConditional: boolean;
} {
  const m = modality.toLowerCase();
  return {
    isNegated: m === "excluded",
    isFutureIntention: m === "deferred",
    isOptional: m === "optional" || m === "deferred",
    isConditional: m === "conditional",
  };
}

function findQuotePosition(clientRequest: string, quote: string): { start: number; end: number } | null {
  const normalized = clientRequest.replace(/\s+/g, " ");
  const normalizedQuote = quote.replace(/\s+/g, " ");
  const idx = normalized.indexOf(normalizedQuote);
  if (idx === -1) return null;
  return { start: idx, end: idx + normalizedQuote.length };
}

function toCandidate(
  c: GeminiCandidate,
  clientRequest: string,
): RequirementCandidate | null {
  const position = findQuotePosition(clientRequest, c.sourceQuote);
  if (!position) return null; // unsupported evidence: reject from automatic commitment
  const classification = MODALITY_CLASSIFICATION[c.modality] ?? "UNCLEAR";
  const disposition = MODALITY_DISPOSITION[c.modality] ?? "UNDECIDED";
  const flags = modalityFlags(c.modality);
  return {
    id: `ai_${crypto.randomUUID().slice(0, 8)}`,
    type: "feature",
    category: c.category,
    title: c.title,
    description: c.description,
    classification,
    disposition,
    evidence: [{ text: c.sourceQuote, start: position.start, end: position.end, source: "client request" }],
    essential: false,
    origin: "ai",
    ruleId: null,
    ambiguityLevel: classification === "UNCLEAR" ? "medium" : "low",
    isNegated: flags.isNegated,
    isFutureIntention: flags.isFutureIntention,
    isOptional: flags.isOptional,
    isConditional: flags.isConditional,
    decisionId: null,
    semanticDecisionKey: c.semanticKey || null,
  };
}

function normTitle(t: string): string {
  return t.toLowerCase().replace(/\s+/g, " ").trim();
}

function mergeCandidates(
  local: RequirementCandidate[],
  ai: RequirementCandidate[],
): RequirementCandidate[] {
  const byKey = new Map<string, RequirementCandidate>();
  for (const c of local) {
    const key = c.semanticDecisionKey ? `${c.semanticDecisionKey}|${normTitle(c.title)}` : c.id;
    byKey.set(key, c);
  }
  for (const c of ai) {
    const key = c.semanticDecisionKey ? `${c.semanticDecisionKey}|${normTitle(c.title)}` : c.id;
    if (byKey.has(key)) continue; // local preferred
    byKey.set(key, c);
  }
  return Array.from(byKey.values());
}

export interface HybridResult {
  result: AnalysisResult;
  aiCandidates: GeminiCandidate[];
  mode: "local" | "ai-assisted";
}

export async function runHybridAnalysis(
  input: AnalysisInput,
  mode: "local" | "ai-assisted",
  aiCandidates: GeminiCandidate[] = [],
): Promise<HybridResult> {
  if (mode === "local" || aiCandidates.length === 0) {
    const result = analyzeProject(input);
    return { result, aiCandidates: [], mode: "local" };
  }

  const converted: RequirementCandidate[] = [];
  for (const c of aiCandidates) {
    const cand = toCandidate(c, input.clientRequest);
    if (cand) converted.push(cand);
  }

  const localConverted: RequirementCandidate[] = input.requirements.map((r) =>
    toRequirementCandidate(r)
  );
  const mergedRequirements = mergeCandidates(localConverted, converted);
  const result = analyzeProject({
    ...input,
      requirements: mergedRequirements.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        category: r.category,
        classification: r.classification,
        originalQuote: r.evidence[0]?.text ?? null,
        sourceReference: r.evidence[0]?.source ?? "hybrid analysis",
        essential: r.essential,
        approved: r.classification === "CONFIRMED",
        origin: (r.origin === "rule" ? "manual" : r.origin) as Requirement["origin"],
      })) as Requirement[],
  });
  return { result, aiCandidates, mode: "ai-assisted" };
}
