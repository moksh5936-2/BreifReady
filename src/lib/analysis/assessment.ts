import {
  DecisionId,
  EvidenceSpan,
  ReadinessState,
  ReadinessAssessment,
  ConflictFinding,
  ImpactAssessment,
  ClarificationQuestion,
  RequirementCandidate,
  DependencyEdge,
  Rule,
} from "@/types";

const PRIORITY_WEIGHT: Record<string, number> = { high: 3, medium: 2, low: 1 };

function dedupeByKey<T>(items: T[], keyOf: (item: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const k = keyOf(item);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

export function detectConflicts(
  clientRequest: string,
  requirements: RequirementCandidate[],
  rules: Rule[],
  approvedClarifications: Map<DecisionId, string>,
): ConflictFinding[] {
  const conflicts: ConflictFinding[] = [];
  const input = clientRequest;

  const resolutionStatus = (decisionId: DecisionId | null): "open" | "resolved" =>
    decisionId != null && approvedClarifications.has(decisionId) && approvedClarifications.get(decisionId) != null && approvedClarifications.get(decisionId)! !== ""
      ? "resolved" : "open";

  const evidenceOf = (pattern: RegExp): EvidenceSpan[] => {
    const spans: EvidenceSpan[] = [];
    let m: RegExpExecArray | null;
    const re = new RegExp(pattern.source, "gi");
    while ((m = re.exec(input)) !== null) {
      spans.push({ text: m[0], start: m.index, end: m.index + m[0].length, source: "client request" });
      if (spans.length >= 2) break;
    }
    return spans;
  };

  const negNear = (keyword: string) => hasNegationNear(input, keyword);

  // Payment contradiction: a positive payment commitment alongside a negated payment statement.
  // A plain exclusion ("no payments") is not a contradiction.
  const payReqs = requirements.filter((r) => /payment|deposit/.test(r.title.toLowerCase()) && r.semanticDecisionKey === "payment.method");
  if (payReqs.length >= 1 && /payment|deposit/i.test(input) && negNear("payment") && hasPositivePaymentCommitment(input)) {
    const a = payReqs[0];
    const b = payReqs.length > 1 ? payReqs[1] : a;
    conflicts.push(makeConflict(a.id, b.id, rules, "req.payment", "dec.payment",
      "Mandatory online payment conflicts with an explicit statement that payments are not needed.",
      "high", resolutionStatus("dec.payment"),
      evidenceOf(/\bonline payment\b/gi), evidenceOf(/\b(no|not|without|don't|do not|cannot|can't|never|exclude)\b.{0,40}(payment|deposit)\b/gi)));
  }

  // Guest-only access versus mandatory accounts.
  if (/\bguest.?only\b|\bguest.?access\b/i.test(input) && /\bmandatory account|account required|must create accounts|must have an account|account is required|accounts are required|must sign.?in/i.test(input)) {
    const g = requirements.find((r) => /guest/.test(r.title.toLowerCase()));
    const acct = requirements.find((r) => /account/.test(r.title.toLowerCase()));
    if (g && acct) {
      conflicts.push(makeConflict(g.id, acct.id, rules, "req.authentication", "dec.authentication",
        "Guest-only access conflicts with mandatory accounts for the same flow.",
        "high", resolutionStatus("dec.authentication"),
        evidenceOf(/\bguest.?only\b|\bguest.?access\b/gi), evidenceOf(/\baccount\b/gi)));
    }
  }

  // Negated accounts/registration versus mandatory login/account.
  if (
    /\b(don['\u2019]t|do not|no|not|without)\b.{0,40}\b(register|registration|create an account|accounts?|sign.?up)\b/i.test(input) &&
    /\b(must|required|need to|have to)\b.{0,30}\b(log.?in|sign.?in|create an account|register|have an account)\b/i.test(input)
  ) {
    const acctReq = requirements.find((r) => /account|register|login|sign.?in/i.test(r.title));
    if (acctReq) {
      conflicts.push(makeConflict(acctReq.id, acctReq.id, rules, "req.authentication", "dec.authentication",
        "A requirement for accounts/login conflicts with an explicit statement that accounts are not wanted.",
        "high", resolutionStatus("dec.authentication"),
        evidenceOf(/\b(no|not|don['\u2019]t|do not)\b.{0,30}\b(register|account|accounts|sign.?up)\b/gi),
        evidenceOf(/\b(must|required|need to|have to)\b.{0,20}\b(log.?in|sign.?in|create an account|register)\b/gi)));
    }
  }

  // Automatic booking versus staff approval for the same flow.
  if (/\b(automatic|instant|self-serve)\b[\s\S]*?\b(book|appointment|reserve)\b/i.test(input)
    && /\b(staff|manual|approve|approval)\b[\s\S]*?\b(book|appointment|reserve)\b/i.test(input)) {
    const bk = requirements.find((r) => /book|appointment|reserve/.test(r.title.toLowerCase()));
    if (bk) {
      conflicts.push(makeConflict(bk.id, bk.id, rules, "req.booking", "dec.booking",
        "Automatic booking conflicts with staff-approval-only for the same booking flow.",
        "high", resolutionStatus("dec.booking"),
        evidenceOf(/\b(automatic|instant|self-serve)\b/gi), evidenceOf(/\b(staff|manual|approve|approval)\b/gi)));
    }
  }

  // One-page-only versus five separate pages.
  if (/\bone.page\b|\bsingle.page\b/i.test(input) && /\b(five|5)\b.*\bpage\b/i.test(input)) {
    conflicts.push(makeConflict("", "", rules, "req.landing.pages", null,
      "One-page-only conflicts with a requirement for five separate pages.",
      "medium", "open",
      evidenceOf(/\bone.page\b|\bsingle.page\b/gi), evidenceOf(/\bfive\b|5\b/gi)));
  }

  // Offline-only operation versus mandatory continuous cloud connectivity.
  if (/\boffline.?only\b/i.test(input) && /\b(continuous cloud|always online|constant connectivity)\b/i.test(input)) {
    conflicts.push(makeConflict("", "", rules, "req.authentication", null,
      "Offline-only operation conflicts with mandatory continuous cloud connectivity.",
      "high", "open",
      evidenceOf(/\boffline.?only\b/gi), evidenceOf(/\bcontinuous cloud\b|\balways online\b|\bconstant connectivity\b/gi)));
  }

  // Conflicting fixed delivery dates.
  const dateMatches = [...input.matchAll(/\by\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}\b/gi)];
  if (dateMatches.length >= 2) {
    conflicts.push(makeConflict("", "", rules, "req.deadline", null,
      "Conflicting fixed delivery dates were supplied for the same milestone.",
      "high", "open",
      evidenceOf(/\by\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}\b/gi)));
  }

  return dedupeByKey(conflicts, (c) => `${c.ruleId}|${c.requirementIdA}|${c.requirementIdB}`);
}

function hasPositivePaymentCommitment(input: string): boolean {
  // A positive payment commitment must not be negated in the surrounding window.
  const re =
    /\b(need|needs|want|wants|require|requires|required|must|should|will|accept|accepts)\b[^.]{0,40}\b(payment|payments|pay|paying|deposit|deposits|card|cards)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(input)) !== null) {
    const windowStart = Math.max(0, m.index - 25);
    let window = input.slice(windowStart, m.index + m[0].length).toLowerCase();
    // Restrict the negation check to the current clause (after the last separator).
    const lastSep = Math.max(window.lastIndexOf(","), window.lastIndexOf(";"), window.lastIndexOf(". "));
    if (lastSep >= 0) window = window.slice(lastSep + 1);
    if (/\b(no|not|don['\u2019]t|do not|without|never|cannot|can['\u2019]t)\b/.test(window)) continue;
    return true;
  }
  return false;
}

function hasNegationNear(input: string, keyword: string, window = 80): boolean {
  const kw = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(
    `\\b(negate|no|not|without|don't|do not|cannot|can't|never|exclude|exclude)\\b.{0,${window}}\\b${kw}(s)?\\b|\\b${kw}(s)?\\b.{0,${window}}\\b(negate|no|not|without|don't|do not|cannot|can't|never|exclude|exclude)\\b`,
    "gi",
  );
  return re.test(input);
}

function makeConflict(
  a: string,
  b: string,
  rules: Rule[],
  ruleId: string,
  decisionId: DecisionId | null,
  explanation: string,
  severity: "low" | "medium" | "high",
  resolutionStatus: "open" | "resolved",
  evidenceA: EvidenceSpan[] = [],
  evidenceB: EvidenceSpan[] = [],
): ConflictFinding {
  return {
    id: `conflict_${a}_${b}`,
    requirementIdA: a,
    requirementIdB: b,
    description: explanation,
    evidenceA,
    evidenceB,
    explanation,
    severity,
    resolutionQuestion: "Which requirement should take priority?",
    resolutionStatus,
    ruleId,
    decisionId,
  };
}

export function assessImpacts(
  requirements: RequirementCandidate[],
  conflicts: ConflictFinding[],
  rules: Rule[],
): ImpactAssessment[] {
  const impacts: ImpactAssessment[] = [];
  let counter = 0;

  for (const r of requirements) {
    if (r.classification === "MISSING") continue;
    const rule = rules.find((rl) => rl.id === r.ruleId);
    for (const imp of (rule?.impacts ?? [])) {
      impacts.push({
        id: `impact_${counter++}`,
        requirementId: r.id,
        decision: r.title,
        dimension: imp.dimension,
        level: imp.level,
        explanation: `${r.title} may affect ${imp.dimension.toLowerCase()}. Rule-based estimate only.`,
        ruleId: r.ruleId,
      });
    }
  }

  for (const c of conflicts) {
    impacts.push({
      id: `impact_${counter++}`,
      requirementId: c.requirementIdA,
      decision: c.description,
      dimension: "Development effort",
      level: c.severity === "high" ? "HIGH" : c.severity === "medium" ? "MEDIUM" : "LOW",
      explanation: `Conflict: ${c.explanation}`,
      ruleId: c.ruleId,
    });
  }

  return impacts;
}

export function prioritiseQuestions(
  requirements: RequirementCandidate[],
  conflicts: ConflictFinding[],
  rules: Rule[],
  answeredIds: Set<string>,
): ClarificationQuestion[] {
  const questions: ClarificationQuestion[] = [];

  for (const c of conflicts) {
    if (c.resolutionStatus === "resolved") continue;
    if (answeredIds.has(c.id)) continue;
    questions.push({
      id: c.id,
      text: c.resolutionQuestion,
      relatedRequirementIds: [c.requirementIdA, c.requirementIdB].filter(Boolean),
      relatedDecisionId: c.decisionId,
      priority: "high",
      reason: `Unresolved conflict: ${c.explanation}`,
      answerType: "single-choice",
      options: ["Keep requirement A", "Keep requirement B", "Modify both"],
      resolutionStatus: "open",
      ruleId: c.ruleId,
    });
  }

  for (const r of requirements) {
    if (r.classification !== "UNCLEAR" && r.classification !== "MISSING") continue;
    if (!r.decisionId) continue;
    if (r.disposition === "EXCLUDED") continue;
    if (answeredIds.has(r.decisionId)) continue;
    // Deferred or optional non-essential items are not active decisions
    // and must not generate mandatory clarification questions.
    if (!r.essential && (r.isFutureIntention || r.isOptional)) continue;
    const rule = rules.find((rl) => rl.id === r.ruleId);
    const priority = r.essential ? "high" : r.ambiguityLevel === "high" ? "medium" : "low";
    questions.push({
      id: r.decisionId,
      text: rule?.questionTemplate || `How should ${r.title.toLowerCase()} be resolved?`,
      relatedRequirementIds: [r.id],
      relatedDecisionId: r.decisionId,
      priority,
      reason: r.classification === "MISSING" ? "A decision has not been supplied." : "Requirement is ambiguous or tentative.",
      answerType: rule?.questionType ?? "text",
      options: rule?.questionOptions ?? [],
      resolutionStatus: "open",
      ruleId: r.ruleId,
    });
  }

  questions.sort((a, b) => {
    const pa = PRIORITY_WEIGHT[a.priority] ?? 0;
    const pb = PRIORITY_WEIGHT[b.priority] ?? 0;
    if (pb !== pa) return pb - pa;
    const da = b.relatedRequirementIds.length - a.relatedRequirementIds.length;
    if (da !== 0) return da;
    return a.id.localeCompare(b.id);
  });

  return questions;
}

interface ReadinessBreakdown {
  state: ReadinessState;
  totalApplicable: number;
  resolvedApplicable: number;
  unresolvedApplicable: number;
  criticalBlockers: string[];
  nonBlockingOpen: string[];
  inactiveOrExcluded: string[];
  progress: number;
  reason: string;
}

function computeReadinessBreakdown(
  requirements: RequirementCandidate[],
  conflicts: ConflictFinding[],
  questions: ClarificationQuestion[],
  dependencies: DependencyEdge[],
): ReadinessBreakdown {
  const criticalBlockers: string[] = [];
  const nonBlockingOpen: string[] = [];
  const inactiveOrExcluded: string[] = [];

  const essentialUnresolved = requirements.filter(
    (r) =>
      r.essential &&
      r.disposition !== "EXCLUDED" &&
      r.disposition !== "DEFERRED" &&
      r.classification !== "CONFIRMED",
  );
  const unresolvedConflicts = conflicts.filter((c) => c.resolutionStatus === "open" && c.severity === "high");

  const activeBlockingEdges = dependencies.filter((d) => {
    if (d.type !== "requires" && d.type !== "dependsOn") return false;
    const src = requirements.find((r) => r.semanticDecisionKey === d.fromRequirementId);
    return src ? src.classification === "CONFIRMED" : false;
  });

  if (requirements.length === 0) {
    inactiveOrExcluded.push("No requirements identified yet.");
  }
if (essentialUnresolved.length > 0) {
  const titles = essentialUnresolved.map((r) => r.title);
  criticalBlockers.push(`Unresolved essential decision(s): ${titles.join(", ")}.`);
}
if (unresolvedConflicts.length > 0) {
  criticalBlockers.push(`${unresolvedConflicts.length} critical conflict(s) unresolved.`);
}
if (activeBlockingEdges.length > 0) {
  criticalBlockers.push(`${activeBlockingEdges.length} mandatory dependency(ies) unsatisfied.`);
}
  if (hasActiveBlockingCycle(activeBlockingEdges)) {
    criticalBlockers.push("Circular prerequisite dependency detected; resolution required.");
  }

  const openHighQuestions = questions.filter((q) => q.resolutionStatus === "open" && q.priority === "high");
  const openNonHigh = questions.filter((q) => q.resolutionStatus === "open" && q.priority !== "high");
  if (openHighQuestions.length > 0) {
    nonBlockingOpen.push(`${openHighQuestions.length} high-priority question(s) open.`);
  }
  if (openNonHigh.length > 0) {
    nonBlockingOpen.push(`${openNonHigh.length} lower-priority question(s) open.`);
  }

  const excluded = requirements.filter((r) => r.classification === "MISSING" && r.isNegated);
  if (excluded.length > 0) {
    inactiveOrExcluded.push(`${excluded.length} explicitly excluded item(s) not treated as commitments.`);
  }
  const conditional = requirements.filter((r) => r.isConditional && r.classification === "UNCLEAR");
  if (conditional.length > 0) {
    inactiveOrExcluded.push(`${conditional.length} conditional item(s) pending activation.`);
  }

  let state: ReadinessState = "READY_FOR_REVIEW";
  if (requirements.length === 0) {
    state = "NEEDS_CLARIFICATION";
  } else if (criticalBlockers.length > 0) {
    state = "BLOCKED";
  } else if (questions.some((q) => q.resolutionStatus === "open")) {
    state = "NEEDS_CLARIFICATION";
  }

  // Applicable decisions = essential requirements + high-severity open/resolved conflicts.
  let totalApplicable = 0;
  let resolvedApplicable = 0;
  for (const r of requirements) {
    if (r.essential) {
      totalApplicable++;
      if (r.classification === "CONFIRMED") resolvedApplicable++;
    }
  }
  for (const c of conflicts) {
    if (c.severity === "high") {
      totalApplicable++;
      if (c.resolutionStatus === "resolved") resolvedApplicable++;
    }
  }

  const progress = totalApplicable === 0 ? 0 : Math.round((resolvedApplicable / totalApplicable) * 100);

  let reason = "";
  if (state === "BLOCKED") {
    const titles = essentialUnresolved.map((r) => r.title);
    reason = "Development is blocked because " + titles.join(" and ") + " remain unresolved.";
  } else if (state === "NEEDS_CLARIFICATION") {
    reason = "Awaiting clarification on open decision(s).";
  } else {
    reason = "All applicable decisions resolved; no critical blockers.";
  }

  return {
    state,
    totalApplicable,
    resolvedApplicable,
    unresolvedApplicable: totalApplicable - resolvedApplicable,
    criticalBlockers,
    nonBlockingOpen,
    inactiveOrExcluded,
    progress,
    reason,
  };
}

function hasActiveBlockingCycle(edges: DependencyEdge[]): boolean {
  const adjacency = new Map<string, string[]>();
  for (const e of edges) {
    if (!adjacency.has(e.fromRequirementId)) adjacency.set(e.fromRequirementId, []);
    adjacency.get(e.fromRequirementId)!.push(e.toRequirementId);
  }
  const color = new Map<string, "white" | "gray" | "black">();
  const dfs = (node: string): boolean => {
    color.set(node, "gray");
    for (const t of adjacency.get(node) ?? []) {
      const c = color.get(t);
      if (c === "gray") return true;
      if (c !== "black" && dfs(t)) return true;
    }
    color.set(node, "black");
    return false;
  };
  for (const n of adjacency.keys()) {
    if (color.get(n) !== "black" && dfs(n)) return true;
  }
  return false;
}

export function assessReadiness(
  requirements: RequirementCandidate[],
  conflicts: ConflictFinding[],
  questions: ClarificationQuestion[],
  dependencies: DependencyEdge[],
): ReadinessAssessment {
  const breakdown = computeReadinessBreakdown(requirements, conflicts, questions, dependencies);

  return {
    state: breakdown.state,
    score: breakdown.progress,
    blockers: breakdown.criticalBlockers,
    factors: [...breakdown.nonBlockingOpen, ...breakdown.inactiveOrExcluded, breakdown.reason],
  };
}
