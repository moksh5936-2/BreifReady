import type {
  AnalysisResult,
  Project,
  Question,
  Requirement,
  RuleConfig,
} from "@/types";
import { analyzeProject, normalizeCategory } from "./index";
import {
  applyClarificationAnswers,
  ensureFollowUpRequirements,
  isDefinitiveAnswer,
  type AnswerInput,
} from "./clarifications";
import { inferResponsibility } from "./responsibility";
import { buildBriefDocument } from "@/lib/brief/briefDocument";

export interface RecalculateResult {
  project: Project;
  analysisResult: AnalysisResult;
}

function effectiveAnswers(questions: Question[]): AnswerInput[] {
  const out: AnswerInput[] = [];
  for (const q of questions) {
    if (!q.answered || !q.answer) continue;
    if (q.resolutionStatus === "reopened" || q.resolutionStatus === "skipped") continue;
    if (!isDefinitiveAnswer(q.answer)) continue;
    out.push({
      id: q.decisionId ?? q.id,
      answer: q.answer,
      relatedRequirementId: q.relatedRequirementId,
      semanticDecisionKey: q.semanticDecisionKey ?? null,
    });
  }
  return out;
}

export function recalculateProjectState(project: Project, ruleConfig: RuleConfig): RecalculateResult {
  const dismissed = new Set(project.dismissedRequirementIds ?? []);
  const answers = effectiveAnswers(project.questions);

  let requirements = project.requirements.filter((r) => !dismissed.has(r.id));
  requirements = applyClarificationAnswers(requirements, answers);
  requirements = ensureFollowUpRequirements(requirements, answers);

  const clarityMap = new Map<string, string>();
  for (const a of answers) {
    clarityMap.set(a.id, a.answer);
    if (a.semanticDecisionKey) clarityMap.set(a.semanticDecisionKey, a.answer);
  }

  const category = normalizeCategory(project.category, project.clientRequest);
  const result = analyzeProject({
    clientRequest: project.clientRequest,
    requirements,
    approvedClarifications: clarityMap,
    previousVersion: null,
    category,
    ruleConfig,
  });

  const previousById = new Map(project.requirements.map((r) => [r.id, r]));
  const nextRequirements: Requirement[] = result.requirements
    .filter((r) => !dismissed.has(r.id))
    .map((r) => {
      const prev = previousById.get(r.id);
      const classification = r.classification;
      const disposition = r.disposition ?? "UNDECIDED";
      const autoApproved = classification === "CONFIRMED" && disposition === "INCLUDED";
      return {
        id: r.id,
        title: r.title,
        description: r.description,
        category: prev?.category ?? r.category ?? "General",
        classification,
        disposition,
        originalQuote: r.evidence[0]?.text ?? prev?.originalQuote ?? null,
        sourceReference: r.evidence[0]?.source ?? prev?.sourceReference ?? "rule-based analysis",
        essential: r.essential,
        approved: prev?.manuallyEdited ? prev.approved : autoApproved,
        origin: prev?.origin ?? (r.origin === "rule" ? "manual" : r.origin),
        semanticDecisionKey: r.semanticDecisionKey ?? null,
        requirementType: r.type,
        responsibility:
          r.responsibility ??
          prev?.responsibility ??
          inferResponsibility({
            requirementType: r.type,
            semanticDecisionKey: r.semanticDecisionKey,
            title: r.title,
          }),
        manuallyEdited: prev?.manuallyEdited,
      };
    });

  const answeredIds = new Set<string>();
  for (const q of project.questions) {
    if (q.answered && q.resolutionStatus !== "reopened" && q.resolutionStatus !== "skipped") {
      answeredIds.add(q.decisionId ?? q.id);
    }
  }

  const previousQuestionsById = new Map(project.questions.map((q) => [q.id, q]));
  const active: Question[] = result.questions
    .filter((q) => q.resolutionStatus === "open")
    .filter((q) => !answeredIds.has(q.id))
    .map((q) => {
      const prev = previousQuestionsById.get(q.id);
      const relatedReq = nextRequirements.find((r) => r.id === q.relatedRequirementIds[0]);
      const status =
        prev?.resolutionStatus === "skipped"
          ? "skipped"
          : prev?.resolutionStatus === "reopened"
            ? "reopened"
            : "open";
      return {
        id: q.id,
        text: prev?.text ?? q.text,
        priority: q.priority,
        relatedRequirementId: q.relatedRequirementIds[0] ?? prev?.relatedRequirementId ?? null,
        answered: false,
        answer: null,
        decisionId: q.relatedDecisionId,
        semanticDecisionKey: relatedReq?.semanticDecisionKey ?? prev?.semanticDecisionKey ?? null,
        answerType: q.answerType,
        options: q.options,
        reason: q.reason,
        resolutionStatus: status,
        previousAnswer: prev?.previousAnswer ?? null,
      };
    });

  const history = project.questions.filter(
    (q) => q.answered && q.resolutionStatus !== "reopened" && !dismissed.has(q.id),
  );
  const historyIds = new Set(history.map((q) => q.id));
  const questions: Question[] = [
    ...active.filter((q) => !historyIds.has(q.id)),
    ...history.filter((q) => answeredIds.has(q.decisionId ?? q.id)),
  ];

  const evidence = nextRequirements
    .filter((r) => r.originalQuote)
    .map((r, index) => ({
      id: `ev_${index}`,
      text: r.originalQuote as string,
      source: r.sourceReference ?? "client request",
      requirementId: r.id,
    }));

  const nextProject: Project = {
    ...project,
    requirements: nextRequirements,
    questions,
    evidence,
    conflicts: result.conflicts.map((c) => ({
      id: c.id,
      requirementIdA: c.requirementIdA,
      requirementIdB: c.requirementIdB,
      description: c.description,
    })),
    dependencies: result.dependencies.map((d) => ({
      id: d.id,
      fromRequirementId: d.fromRequirementId,
      toRequirementId: d.toRequirementId,
      type: d.type,
    })),
    impacts: result.impacts.map((i) => ({
      id: i.id,
      area: i.dimension,
      level: i.level,
      description: i.explanation,
    })),
    readiness: result.readiness,
  };

  nextProject.brief = buildBriefDocument(nextProject).text;
  nextProject.updatedAt = new Date().toISOString();

  return { project: nextProject, analysisResult: result };
}
