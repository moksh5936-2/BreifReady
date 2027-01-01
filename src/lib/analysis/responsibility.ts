import type { Requirement, RequirementType, Responsibility } from "@/types";

export interface ResponsibilityInput {
  requirementType?: RequirementType | null;
  semanticDecisionKey?: string | null;
  title?: string;
}

export function inferResponsibility(input: ResponsibilityInput): Responsibility {
  const key = input.semanticDecisionKey ?? null;
  const type = input.requirementType ?? null;
  if (key === "content.owner") return "client";
  if (key === "delivery.deadline") return "constraint";
  if (key && key.startsWith("exclusion.")) return "constraint";
  if (type === "content-ownership") return "client";
  if (type === "deadline" || type === "budget") return "constraint";
  if (type === "exclusion") return "constraint";
  if (type === "hosting" || type === "maintenance" || type === "integration") return "external";
  if (type === "design" || type === "acceptance-criteria") return "shared";
  return "developer";
}

export function responsibilityLabel(r: Responsibility | undefined): string {
  switch (r) {
    case "client":
      return "Client responsibility";
    case "developer":
      return "Developer responsibility";
    case "shared":
      return "Shared responsibility";
    case "external":
      return "External dependency";
    case "constraint":
      return "Constraint";
    default:
      return "Open decision";
  }
}

export function responsibilityOf(r: Pick<Requirement, "responsibility" | "requirementType" | "semanticDecisionKey" | "title">): Responsibility {
  return r.responsibility ?? inferResponsibility({
    requirementType: r.requirementType,
    semanticDecisionKey: r.semanticDecisionKey,
    title: r.title,
  });
}
