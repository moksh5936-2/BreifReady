import type { Project, Question, Requirement } from "@/types";
import { responsibilityOf } from "@/lib/analysis/responsibility";
import { SEMANTIC_LABELS, semanticLabel } from "@/types";

export interface BriefSection {
  key: string;
  title: string;
  lines: string[];
  content: string;
  optional: boolean;
}

export interface BriefDocument {
  sections: BriefSection[];
  text: string;
}

const TO_BE_CONFIRMED = "To be confirmed";

function isApproved(r: Requirement): boolean {
  return r.classification === "CONFIRMED" && r.disposition === "INCLUDED" && r.approved;
}

function isActive(r: Requirement): boolean {
  return r.disposition !== "EXCLUDED" && r.disposition !== "DEFERRED";
}

function quoteOf(r: Requirement): string {
  return r.originalQuote ? ` — “${r.originalQuote}”` : "";
}

export function clientResponsibilityText(r: Requirement): string {
  const title = r.title.replace(/^Client will provide\s+/i, "").trim();
  const map: Record<string, string> = {
    photo: "photographs",
    image: "images",
    picture: "photographs",
    content: "content",
    text: "copy",
  };
  const object = map[title.toLowerCase()] ?? title;
  return `Provide ${object}${quoteOf(r)}`;
}

export function developerTaskFor(r: Requirement): string {
  const key = r.semanticDecisionKey ?? "";
  const title = r.title;
  const lower = title.toLowerCase();
  const desc = r.description.toLowerCase();

  if (key === "booking.method" || key === "booking.recipient" || key === "booking.availability") {
    if (/staff|manual|approv/.test(desc) || /staff|manual|approv/.test(lower)) {
      return "Implement appointment requests requiring staff approval.";
    }
    if (/automatic|auto|instant/.test(desc) || /automatic|auto|instant/.test(lower)) {
      return "Implement automatic appointment confirmation with availability checks.";
    }
    return `Implement the booking workflow (${title.toLowerCase()}).`;
  }
  if (/^services?$/.test(lower)) return "Display the salon's service catalogue.";
  if (/^prices?$/.test(lower)) return "Display the supplied prices for each service.";
  if (key === "delivery.deadline" || key === "exclusion.payment") return "";
  if (key.startsWith("exclusion.") || key === "content.owner") return "";
  if (key === "payment.method" || key === "payment.provider") return `Implement ${lower} handling.`;
  if (key === "booking.deposit") return "Implement booking deposits.";
  if (r.requirementType === "deliverable") return `Build the ${lower}.`;
  return `Implement ${lower}.`;
}

function resolveDependencyLabel(project: Project, key: string): string {
  const req = project.requirements.find((r) => r.semanticDecisionKey === key);
  if (req) return req.title;
  return semanticLabel(key, key);
}

function buildSections(project: Project): BriefSection[] {
  const approved = project.requirements.filter(isApproved);
  const requirements = project.requirements;

  const deliverables = approved.filter(
    (r) => responsibilityOf(r) !== "client" && responsibilityOf(r) !== "constraint",
  );

  const functional = approved.filter((r) => {
    const resp = responsibilityOf(r);
    if (resp === "client" || resp === "constraint") return false;
    if (r.semanticDecisionKey === "design.reference") return false;
    return true;
  });

  const nonFunctional = requirements.filter(
    (r) => isActive(r) && (r.requirementType === "design" || r.requirementType === "hosting" || r.requirementType === "maintenance" || r.category === "NON_FUNCTIONAL"),
  );

  const clientResp = requirements.filter(
    (r) => isActive(r) && responsibilityOf(r) === "client",
  );

  const developerResp = approved.filter((r) => {
    const resp = responsibilityOf(r);
    return resp === "developer" || resp === "shared" || resp === "external";
  });

  const dependencies = project.dependencies.map((d) => {
    const from = resolveDependencyLabel(project, d.fromRequirementId);
    const to = resolveDependencyLabel(project, d.toRequirementId);
    return `${from} → ${to} (${d.type})`;
  });

  const deadlines = requirements.filter((r) => isActive(r) && r.semanticDecisionKey === "delivery.deadline");
  const constraintLines = deadlines.map((r) => {
    const desc = r.description.replace(/^A delivery constraint was mentioned:\s*/i, "");
    if (r.classification === "CONFIRMED") {
      const confirmed = r.description.match(/Confirmed delivery deadline:\s*(.+)$/i);
      return `Launch deadline: ${confirmed ? confirmed[1] : desc}${quoteOf(r)}`;
    }
    return `Launch deadline not confirmed yet (${desc || "To be confirmed"}).`;
  });

  const excluded = requirements.filter((r) => r.disposition === "EXCLUDED");
  const deferred = requirements.filter((r) => r.disposition === "DEFERRED");

  const openQuestions = project.questions.filter((q) => !q.answered || q.resolutionStatus === "reopened");
  const openConflicts = project.conflicts;

  const outstanding = [
    ...openQuestions.map((q) => q.text),
    ...openConflicts
      .filter((c) => !openQuestions.some((q) => q.text === c.description))
      .map((c) => c.description),
  ];

  const checklist = approved
    .filter((r) => responsibilityOf(r) !== "client" && responsibilityOf(r) !== "constraint")
    .map(developerTaskFor)
    .filter(Boolean);

  const readinessLines = [
    `Status: ${project.readiness.state.replace(/_/g, " ")}`,
    `Readiness: ${project.readiness.resolved ?? 0} of ${project.readiness.total ?? 0} applicable decisions resolved (${project.readiness.score}%)`,
    ...project.readiness.blockers.map((b) => `Blocker: ${b}`),
    project.readiness.nextAction ? `Next action: ${project.readiness.nextAction}` : "",
  ].filter(Boolean);

  const sections: BriefSection[] = [
    {
      key: "overview",
      title: "01. Project overview",
      optional: false,
      lines: [
        project.name || "Untitled project",
        project.category ? `Category: ${project.category}` : "",
        "",
        "Client request:",
        project.clientRequest || TO_BE_CONFIRMED,
      ].filter(Boolean),
      content: "",
    },
    {
      key: "deliverables",
      title: "02. Confirmed deliverables",
      optional: false,
      lines: deliverables.length ? deliverables.map((r) => `• ${r.title}${quoteOf(r)}`) : [TO_BE_CONFIRMED],
      content: "",
    },
    {
      key: "requirements",
      title: "03. Functional requirements",
      optional: false,
      lines: functional.length ? functional.map((r) => `• ${r.title}${quoteOf(r)}`) : [TO_BE_CONFIRMED],
      content: "",
    },
    {
      key: "nonfunctional",
      title: "04. Non-functional requirements",
      optional: true,
      lines: nonFunctional.map((r) => `• ${r.title}${quoteOf(r)}`),
      content: "",
    },
    {
      key: "client",
      title: "05. Client responsibilities",
      optional: true,
      lines: clientResp.map((r) => `• ${clientResponsibilityText(r)}`),
      content: "",
    },
    {
      key: "developer",
      title: "06. Developer responsibilities",
      optional: false,
      lines: developerResp.length ? developerResp.map((r) => `• ${developerTaskFor(r) || r.title}`) : [TO_BE_CONFIRMED],
      content: "",
    },
    {
      key: "dependencies",
      title: "07. Dependencies",
      optional: true,
      lines: dependencies.length ? dependencies.map((d) => `• ${d}`) : [],
      content: "",
    },
    {
      key: "constraints",
      title: "08. Timeline and constraints",
      optional: false,
      lines: constraintLines.length ? constraintLines.map((l) => `• ${l}`) : [TO_BE_CONFIRMED],
      content: "",
    },
    {
      key: "exclusions",
      title: "09. Explicit exclusions",
      optional: true,
      lines: excluded.map((r) => `• ${r.title}${quoteOf(r)}`),
      content: "",
    },
    {
      key: "deferred",
      title: "10. Deferred scope",
      optional: true,
      lines: deferred.map((r) => `• ${r.title}${quoteOf(r)}`),
      content: "",
    },
    {
      key: "decisions",
      title: "11. Outstanding decisions",
      optional: false,
      lines: outstanding.length ? outstanding.map((o) => `• ${o}`) : ["All decisions resolved."],
      content: "",
    },
    {
      key: "readiness",
      title: "12. Readiness assessment",
      optional: false,
      lines: readinessLines,
      content: "",
    },
    {
      key: "checklist",
      title: "13. Development checklist",
      optional: false,
      lines: checklist.length ? checklist.map((c) => `• [ ] ${c}`) : ["No approved development tasks yet."],
      content: "",
    },
  ];

  return sections.map((s) => ({ ...s, content: s.lines.join("\n") }));
}

export function visibleSections(doc: BriefDocument): BriefSection[] {
  return doc.sections.filter((s) => !s.optional || s.lines.length > 0);
}

export function buildBriefDocument(project: Project): BriefDocument {
  const sections = buildSections(project);
  const visible = sections.filter((s) => !s.optional || s.lines.length > 0);
  const text = visible.map((s) => `# ${s.title}\n${s.content}`).join("\n\n");
  return { sections, text };
}

export function hashString(value: string): string {
  let h = 0;
  for (let i = 0; i < value.length; i++) {
    h = (Math.imul(31, h) + value.charCodeAt(i)) | 0;
  }
  return String(h >>> 0);
}

export function sectionWithOverride(
  project: Project,
  section: BriefSection,
): { content: string; override: boolean; stale: boolean } {
  const override = project.briefOverrides?.[section.key];
  if (!override) return { content: section.content, override: false, stale: false };
  const currentHash = hashString(section.content);
  return {
    content: override.text,
    override: true,
    stale: override.sourceHash !== currentHash,
  };
}

export function outstandingQuestion(q: Question): boolean {
  return !q.answered || q.resolutionStatus === "reopened";
}

export { SEMANTIC_LABELS };
