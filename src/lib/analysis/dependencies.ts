import {
  DecisionId,
  DependencyEdge,
  RequirementCandidate,
} from "@/types";

type Edge = {
  id: string;
  from: string;
  to: string;
  type: "requires" | "dependsOn" | "relatesTo" | "affects" | "conflictsWith";
  ruleId: string;
  reason: string;
  blocking: boolean;
};

function edgeId(from: string, to: string, type: string): string {
  return `${from}->${to}:${type}`;
}

const BLOCKING_TYPES = new Set(["requires", "dependsOn"]);

function isBlocking(type: string): boolean {
  return BLOCKING_TYPES.has(type);
}

/* ------------------------------------------------------------------ */
/* Rule-driven dependency extraction                                  */
/* ------------------------------------------------------------------ */

function bookingDependencies(
  input: string,
  clauses: ClauseLike[],
  approvedClarifications: Map<DecisionId, string> = new Map(),
): Edge[] {
  const edges: Edge[] = [];
  const seen = new Set<string>();
  const hasBooking = clauses.some((c) => /\b(book|booking|appointment|reserve|reservation|slot|schedule)\b/i.test(c.text));
  if (!hasBooking) return edges;

  const inputLow = input.toLowerCase();
  let decidedAuto = /\b(automatic|auto[-]?confirm|instant|self-serve|online booking)\b/i.test(inputLow);
  let decidedStaff = /\b(manual|staff|approve|approval|by phone|by email|receptionist)\b/i.test(inputLow);

  // Also check clarifications for booking method decision
  const bookingDecision = approvedClarifications.get("dec.booking");
  if (bookingDecision) {
    const bookingLow = bookingDecision.toLowerCase();
    if (bookingLow.includes("automatic") || bookingLow.includes("instant") || bookingLow.includes("self-serve")) {
      decidedAuto = true;
    }
    if (bookingLow.includes("staff") || bookingLow.includes("manual") || bookingLow.includes("approve") || bookingLow.includes("approval")) {
      decidedStaff = true;
    }
  }

  if (decidedAuto) {
    const id = edgeId("booking.method", "booking.availability", "requires");
    if (!seen.has(id)) {
      seen.add(id);
      edges.push({
        id,
        from: "booking.method",
        to: "booking.availability",
        type: "requires",
        ruleId: "dep.booking.availability",
        reason: "Automatic booking requires a real-time availability source.",
        blocking: true,
      });
    }
  }
  if (decidedStaff) {
    const id = edgeId("booking.method", "booking.recipient", "requires");
    if (!seen.has(id)) {
      seen.add(id);
      edges.push({
        id,
        from: "booking.method",
        to: "booking.recipient",
        type: "requires",
        ruleId: "dep.booking.recipient",
        reason: "Staff-approved booking requires a designated request recipient.",
        blocking: true,
      });
    }
  }
  return edges;
}

function paymentDependencies(input: string, clauses: ClauseLike[]): Edge[] {
  const edges: Edge[] = [];
  const seen = new Set<string>();
  const hasPayment = clauses.some((c) => /\b(payment|payments|deposit|pay|checkout|transaction)\b/i.test(c.text));
  if (!hasPayment) return edges;
  const id = edgeId("payment.method", "payment.provider", "requires");
  if (!seen.has(id)) {
    seen.add(id);
    edges.push({
      id,
      from: "payment.method",
      to: "payment.provider",
      type: "requires",
      ruleId: "dep.payment.provider",
      reason: "Online payments require a payment provider decision.",
      blocking: true,
    });
  }
  return edges;
}

function contactDependencies(input: string, clauses: ClauseLike[]): Edge[] {
  const edges: Edge[] = [];
  const seen = new Set<string>();
  const hasContact = clauses.some((c) => /\b(contact|enquiry|inquiry|message|form)\b/i.test(c.text));
  if (!hasContact) return edges;
  const id = edgeId("contact.form", "contact.submissionDestination", "requires");
  if (!seen.has(id)) {
    seen.add(id);
    edges.push({
      id,
      from: "contact.form",
      to: "contact.submissionDestination",
      type: "requires",
      ruleId: "dep.contact.recipient",
      reason: "A contact form requires a submission destination.",
      blocking: true,
    });
  }
  return edges;
}

interface ClauseLike {
  text: string;
}

/* ------------------------------------------------------------------ */
/* Graph                                                              */
/* ------------------------------------------------------------------ */

export class DependencyGraph {
  private edges: Map<string, Edge> = new Map();
  private adjacency: Map<string, string[]> = new Map();

  constructor(edges: Edge[]) {
    for (const e of edges) {
      this.edges.set(e.id, e);
      if (!isBlocking(e.type)) continue;
      if (!this.adjacency.has(e.from)) this.adjacency.set(e.from, []);
      this.adjacency.get(e.from)!.push(e.to);
    }
  }

  getOutgoing(requirementId: string): Edge[] {
    const targets = this.adjacency.get(requirementId) ?? [];
    return targets.map((t) => this.findEdge(requirementId, t)).filter(Boolean) as Edge[];
  }

  private findEdge(from: string, to: string): Edge | undefined {
    for (const e of this.edges.values()) {
      if (e.from === from && e.to === to) return e;
    }
    return undefined;
  }

  hasBlockingCycle(): boolean {
    const color = new Map<string, "white" | "gray" | "black">();
    const dfs = (node: string): boolean => {
      color.set(node, "gray");
      for (const t of this.adjacency.get(node) ?? []) {
        const c = color.get(t);
        if (c === "gray") return true;
        if (c !== "black" && dfs(t)) return true;
      }
      color.set(node, "black");
      return false;
    };
    for (const n of this.adjacency.keys()) {
      if (color.get(n) !== "black" && dfs(n)) return true;
    }
    return false;
  }

  blockingEdges(): Edge[] {
    return Array.from(this.edges.values()).filter((e) => isBlocking(e.type));
  }

  allEdges(): Edge[] {
    return Array.from(this.edges.values());
  }
}

export function buildDependencyGraph(
  input: string,
  requirements: RequirementCandidate[],
  approvedClarifications: Map<DecisionId, string> = new Map(),
): { edges: DependencyEdge[]; graph: DependencyGraph; hasBlockingCycle: boolean } {
  const clauses: ClauseLike[] = requirements.map((r) => ({ text: r.title }));
  const raw: Edge[] = [];
  raw.push(...bookingDependencies(input, clauses, approvedClarifications));
  raw.push(...paymentDependencies(input, clauses));
  raw.push(...contactDependencies(input, clauses));

  const edges: DependencyEdge[] = raw.map((e) => ({
    id: e.id,
    fromRequirementId: e.from,
    toRequirementId: e.to,
    type: e.type,
    ruleId: e.ruleId,
    reason: e.reason,
  }));

  const graph = new DependencyGraph(raw);
  return {
    edges,
    graph,
    hasBlockingCycle: graph.hasBlockingCycle(),
  };
}
