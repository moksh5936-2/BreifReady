export type ProjectId = string;

export type RequirementId = string;

export type VersionId = string;

export type RequirementClassification = "CONFIRMED" | "UNCLEAR" | "MISSING";

export type ReadinessState = "BLOCKED" | "NEEDS_CLARIFICATION" | "READY_FOR_REVIEW";

export type ImpactLevel = "LOW" | "MEDIUM" | "HIGH" | "UNKNOWN";

export type RequirementDisposition = "INCLUDED" | "EXCLUDED" | "DEFERRED" | "UNDECIDED";

export type Responsibility = "client" | "developer" | "shared" | "external" | "constraint" | "open-decision";

export interface Requirement {
  id: RequirementId;
  title: string;
  description: string;
  category: string;
  classification: RequirementClassification;
  disposition: RequirementDisposition;
  originalQuote: string | null;
  sourceReference: string | null;
  essential: boolean;
  approved: boolean;
  origin: "manual" | "ai" | "client";
  semanticDecisionKey?: string | null;
  requirementType?: RequirementType;
  responsibility?: Responsibility;
  manuallyEdited?: boolean;
}

export interface BriefSectionOverride {
  text: string;
  sourceHash: string;
  editedAt: string;
}

export interface Evidence {
  id: string;
  text: string;
  source: string;
  requirementId: RequirementId | null;
}

export interface Dependency {
  id: string;
  fromRequirementId: RequirementId;
  toRequirementId: RequirementId;
  type: "requires" | "dependsOn" | "relatesTo" | "affects" | "conflictsWith";
}

export interface Conflict {
  id: string;
  requirementIdA: RequirementId;
  requirementIdB: RequirementId;
  description: string;
}

export interface Question {
  id: string;
  text: string;
  priority: "low" | "medium" | "high";
  relatedRequirementId: RequirementId | null;
  answered: boolean;
  answer: string | null;
  decisionId?: string | null;
  semanticDecisionKey?: string | null;
  answerType?: "text" | "yes-no" | "single-choice" | "date" | "numeric";
  options?: string[];
  reason?: string | null;
  resolutionStatus?: "open" | "resolved" | "skipped" | "reopened";
  previousAnswer?: string | null;
  answeredAt?: string | null;
}

export interface Impact {
  id: string;
  area: string;
  level: ImpactLevel;
  description: string;
}

export type ScopeChangeStatus = "pending" | "accepted" | "rejected";
export type ScopeChangeKind = "ADDED" | "REMOVED" | "MODIFIED" | "DEFERRED" | "EXCLUDED" | "INCLUDED";

export interface ScopeChange {
  id: string;
  description: string;
  trigger: string;
  impact: ImpactLevel;
  approved: boolean;
  status?: ScopeChangeStatus;
  kind?: ScopeChangeKind;
  requirementId?: RequirementId | null;
  affectedRequirementIds?: RequirementId[];
  requirementTitle?: string | null;
  previousDisposition?: RequirementDisposition | null;
  proposedDisposition?: RequirementDisposition | null;
  evidence?: string | null;
  clientMessage?: string | null;
  createdAt?: string | null;
}

export interface ReadinessAssessment {
  state: ReadinessState;
  score: number; // 0-100
  blockers: string[];
  factors: string[];
  resolved?: number;
  total?: number;
  unresolvedQuestions?: number;
  nextAction?: string;
}

export interface ProjectVersion {
  id: VersionId;
  projectId: ProjectId;
  name: string;
  brief: string;
  createdAt: string;
  requirements: Requirement[];
}

export interface Project {
  id: ProjectId;
  name: string;
  category: string | null;
  clientRequest: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
  ownerId: string | null;
  revision: number;
  requirements: Requirement[];
  evidence: Evidence[];
  dependencies: Dependency[];
  conflicts: Conflict[];
  questions: Question[];
  impacts: Impact[];
  scopeChanges: ScopeChange[];
  readiness: ReadinessAssessment;
  brief: string;
  currentVersionId: VersionId | null;
  baseline?: Requirement[] | null;
  baselineApprovedAt?: string | null;
  briefOverrides?: Record<string, BriefSectionOverride> | null;
  dismissedRequirementIds?: string[] | null;
}

export interface NewProjectInput {
  name: string;
  category: string | null;
  clientRequest: string;
}

export const EMPTY_PROJECT: Project = {
  id: "",
  name: "",
  category: null,
  clientRequest: "",
  createdAt: "",
  updatedAt: "",
  archived: false,
  ownerId: null,
  revision: 1,
  requirements: [],
  evidence: [],
  dependencies: [],
  conflicts: [],
  questions: [],
  impacts: [],
  scopeChanges: [],
  readiness: { state: "BLOCKED", score: 0, blockers: [], factors: [] },
  brief: "",
  currentVersionId: null,
  baseline: null,
  baselineApprovedAt: null,
  briefOverrides: null,
  dismissedRequirementIds: null,
};

/* ---------- Analysis engine types ---------- */

export type ProjectCategory =
  | "landing-page"
  | "business-website"
  | "e-commerce-website"
  | "appointment-booking-system"
  | "enquiry-contact-form"
  | "portfolio-website"
  | "dashboard-application"
  | "unknown";

export type RuleId = string;
export type DecisionId = string;

export type RequirementType =
  | "deliverable"
  | "feature"
  | "deadline"
  | "budget"
  | "content-ownership"
  | "hosting"
  | "design"
  | "authentication"
  | "payments"
  | "integration"
  | "administration"
  | "acceptance-criteria"
  | "maintenance"
  | "exclusion";

export type AmbiguityLevel = "low" | "medium" | "high";

export interface EvidenceSpan {
  text: string;
  start: number;
  end: number;
  source: string;
}

export interface RequirementCandidate {
  id: RequirementId;
  type: RequirementType;
  category: string;
  title: string;
  description: string;
  classification: RequirementClassification;
  disposition: RequirementDisposition;
  evidence: EvidenceSpan[];
  essential: boolean;
  origin: "rule" | "manual" | "ai";
  ruleId: RuleId | null;
  ambiguityLevel: AmbiguityLevel;
  isNegated: boolean;
  isFutureIntention: boolean;
  isOptional: boolean;
  isConditional: boolean;
  decisionId: DecisionId | null;
  semanticDecisionKey: string | null;
  responsibility?: Responsibility;
}

export interface Rule {
  id: RuleId;
  category: ProjectCategory | "all";
  match: (input: string, ctx: RuleMatchContext) => RuleMatch[];
  prerequisite?: DecisionId;
  conflictWith?: RuleId[];
  impacts: Array<{ dimension: string; level: ImpactLevel }>;
  questionTemplate: string;
  questionType: "text" | "yes-no" | "single-choice" | "date" | "numeric";
  questionOptions: string[];
  essential: boolean;
  explanation: string;
  decisionId: DecisionId | null;
}

export interface RuleMatch {
  ruleId: RuleId;
  decisionId: DecisionId | null;
  semanticDecisionKey: string | null;
  title: string;
  description: string;
  type: RequirementType;
  category: string;
  evidence: EvidenceSpan[];
  classification: RequirementClassification;
  essential: boolean;
  ambiguityLevel: AmbiguityLevel;
  isNegated: boolean;
  isFutureIntention: boolean;
  isOptional: boolean;
  isConditional: boolean;
}

export interface RuleMatchContext {
  category: ProjectCategory;
  requirements: RequirementCandidate[];
  decisions: Map<DecisionId, string | null>;
}

export interface DependencyEdge {
  id: string;
  fromRequirementId: RequirementId;
  toRequirementId: RequirementId;
  type: "requires" | "dependsOn" | "relatesTo" | "affects" | "conflictsWith";
  ruleId: RuleId;
  reason: string;
}

export interface ConflictFinding {
  id: Conflict["id"];
  requirementIdA: RequirementId;
  requirementIdB: RequirementId;
  description: string;
  evidenceA: EvidenceSpan[];
  evidenceB: EvidenceSpan[];
  explanation: string;
  severity: "low" | "medium" | "high";
  resolutionQuestion: string;
  resolutionStatus: "open" | "resolved";
  ruleId: RuleId;
  decisionId: DecisionId | null;
}

export interface ImpactAssessment {
  id: Impact["id"];
  requirementId: RequirementId;
  decision: string;
  dimension: string;
  level: ImpactLevel;
  explanation: string;
  ruleId: RuleId | null;
}

export interface ClarificationQuestion {
  id: string;
  text: string;
  relatedRequirementIds: RequirementId[];
  relatedDecisionId: DecisionId | null;
  priority: "low" | "medium" | "high";
  reason: string;
  answerType: "text" | "yes-no" | "single-choice" | "date" | "numeric";
  options: string[];
  resolutionStatus: "open" | "resolved";
  ruleId: RuleId | null;
}

export interface ScopeChangeRecord {
  id: string;
  type: "ADDED" | "REMOVED" | "MODIFIED" | "RECLASSIFIED" | "CONFIRMED" | "DEFERRED" | "EXCLUDED";
  previousValue: string | null;
  proposedValue: string | null;
  affectedRequirementIds: RequirementId[];
  potentialImpact: ImpactLevel;
  supportingEvidence: string[];
  approved: boolean;
}

export interface AnalysisInput {
  clientRequest: string;
  requirements: Requirement[];
  approvedClarifications: Map<DecisionId, string>;
  previousVersion: ProjectVersion | null;
  category: ProjectCategory;
  ruleConfig: RuleConfig;
}

export interface RuleConfig {
  enabledRuleIds: Set<RuleId>;
  maxRequestSize: number;
}

export interface AnalysisResult {
  requirements: RequirementCandidate[];
  evidence: EvidenceSpan[];
  dependencies: DependencyEdge[];
  conflicts: ConflictFinding[];
  impacts: ImpactAssessment[];
  questions: ClarificationQuestion[];
  scopeChanges: ScopeChangeRecord[];
  readiness: ReadinessAssessment;
  explanations: Array<{ ruleId: RuleId | null; decisionId: DecisionId | null; text: string }>;
}

export interface ReadinessProgress {
  resolved: number;
  applicable: number;
}

export const MAX_REQUEST_SIZE = 10000;

export const DEFAULT_RULE_CONFIG: RuleConfig = {
  enabledRuleIds: new Set(),
  maxRequestSize: MAX_REQUEST_SIZE,
};

/* ------------------------------------------------------------------ */
/* Centralised semantic labels                                        */
/* ------------------------------------------------------------------ */

export const SEMANTIC_LABELS: Record<string, string> = {
  "deliverable.primary": "Primary deliverable",
  "content.owner": "Content ownership",
  "design.reference": "Design references",
  "delivery.deadline": "Launch deadline",
  "payment.method": "Payment method",
  "payment.provider": "Payment provider",
  "authentication.method": "Authentication method",
  "booking.method": "Booking confirmation method",
  "booking.method.automatic": "Automatic booking confirmation",
  "booking.method.staff": "Staff-approved booking confirmation",
  "booking.recipient": "Booking request recipient",
  "booking.deposit": "Booking deposit",
  "booking.availability": "Booking availability source",
  "contact.submissionDestination": "Contact form submission destination",
  "ecommerce.checkout": "E-commerce checkout",
  "landing.page.structure": "Landing page structure",
  "feature.conditional": "Conditional functionality",
  "exclusion.payment": "Excluded online payments",
  "exclusion.booking": "Excluded booking",
  "exclusion.login": "Excluded login/accounts",
  "exclusion.delivery": "Excluded delivery",
  "exclusion.hosting": "Excluded hosting",
  "exclusion.maintenance": "Excluded maintenance",
};

export function semanticLabel(key: string | null | undefined, fallback: string): string {
  if (!key) return fallback;
  return SEMANTIC_LABELS[key] ?? fallback;
}

