import { create, type UseBoundStore } from "zustand";
import { type StoreApi } from "zustand/vanilla";
import {
  EMPTY_PROJECT,
  Project,
  Requirement,
  RequirementClassification,
  AnalysisResult,
  AnalysisInput,
  RuleConfig,
} from "@/types";
import { normalizeCategory, defaultRuleConfig, runHybridAnalysis } from "@/lib/analysis";
import { signOut } from "@/lib/supabase/client";
import {
  getProject,
  createProject,
  saveVersion,
  type ProjectData,
} from "@/lib/supabase/projects";
import { ProjectDataSchema } from "@/lib/supabase/projects";

export interface ProjectState {
  project: Project;
  isGuest: boolean;
  user: { id: string; email: string | null } | null;
  analysisResult: AnalysisResult | null;
  analysisMode: "local" | "ai-assisted";
  analysisLoading: boolean;
  ruleConfig: RuleConfig;
  setProject: (project: Project) => void;
  resetProject: () => void;
  setClientRequest: (value: string) => void;
  setProjectName: (value: string) => void;
  setCategory: (value: string | null) => void;
  setAnalysisMode: (mode: "local" | "ai-assisted") => void;
  setUser: (user: { id: string; email: string | null } | null) => void;
  signOut: () => Promise<void>;
  addRequirement: (requirement: Omit<Requirement, "id">) => void;
  updateRequirement: (id: string, patch: Partial<Requirement>) => void;
  removeRequirement: (id: string) => void;
  classifyRequirement: (id: string, classification: RequirementClassification) => void;
  toggleEssential: (id: string) => void;
  toggleApproved: (id: string) => void;
  addQuestion: (text: string, priority: "low" | "medium" | "high") => void;
  answerQuestion: (id: string, answer: string) => void;
  updateReadiness: (readiness: Project["readiness"]) => void;
  setBrief: (brief: string) => void;
  addImpact: (impact: Project["impacts"][number]) => void;
  addScopeChange: (scopeChange: Project["scopeChanges"][number]) => void;
  runAnalysis: (mode?: "local" | "ai-assisted") => Promise<AnalysisResult | undefined>;
  applyAnalysis: (result: AnalysisResult) => void;
  acceptScopeChange: (id: string) => void;
  rejectScopeChange: (id: string) => void;
  saveProject: () => Promise<void>;
  loadProject: (id: string) => Promise<void>;
  saveGuestSession: () => void;
  restoreGuestSession: () => boolean;
  clearGuestSession: () => void;
  guestSessionConsent: boolean;
  setGuestSessionConsent: (v: boolean) => void;
}

const makeId = (prefix: string) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;

const createStore = (
  set: (partial: ProjectState | Partial<ProjectState> | ((state: ProjectState) => ProjectState | Partial<ProjectState>)) => void,
  get: () => ProjectState
): ProjectState => ({
project: EMPTY_PROJECT,
isGuest: true,
user: null,
analysisResult: null,
analysisMode: "local",
analysisLoading: false,
ruleConfig: defaultRuleConfig(),
guestSessionConsent: false,
  setProject: (project: Project) => set({ project }),
  resetProject: () => set({ project: EMPTY_PROJECT }),
  setClientRequest: (value: string) =>
    set((state) => ({ project: { ...state.project, clientRequest: value } })),
  setProjectName: (value: string) =>
    set((state) => ({ project: { ...state.project, name: value } })),
  setCategory: (value: string | null) =>
    set((state) => ({ project: { ...state.project, category: value } })),
  setAnalysisMode: (mode: "local" | "ai-assisted") => set({ analysisMode: mode }),
  setUser: (user) => set({ user, isGuest: !user }),
  signOut: async () => {
    await signOut();
    set({ user: null, isGuest: true, project: EMPTY_PROJECT, analysisResult: null });
  },
  addRequirement: (requirement: Omit<Requirement, "id">) => {
    const id = makeId("req") as unknown as Requirement["id"];
    const newReq: Requirement = { ...requirement, id };
    set((state) => ({
      project: {
        ...state.project,
        requirements: [...state.project.requirements, newReq],
      },
    }));
  },
  updateRequirement: (id: string, patch: Partial<Requirement>) =>
    set((state) => ({
      project: {
        ...state.project,
        requirements: state.project.requirements.map((r) =>
          r.id === id ? { ...r, ...patch } : r
        ),
      },
    })),
  removeRequirement: (id: string) =>
    set((state) => ({
      project: {
        ...state.project,
        requirements: state.project.requirements.filter((r) => r.id !== id),
      },
    })),
  classifyRequirement: (id: string, classification: RequirementClassification) =>
    set((state) => ({
      project: {
        ...state.project,
        requirements: state.project.requirements.map((r) =>
          r.id === id ? { ...r, classification } : r
        ),
      },
    })),
  toggleEssential: (id: string) =>
    set((state) => ({
      project: {
        ...state.project,
        requirements: state.project.requirements.map((r) =>
          r.id === id ? { ...r, essential: !r.essential } : r
        ),
      },
    })),
  toggleApproved: (id: string) =>
    set((state) => ({
      project: {
        ...state.project,
        requirements: state.project.requirements.map((r) =>
          r.id === id ? { ...r, approved: !r.approved } : r
        ),
      },
    })),
  addQuestion: (text: string, priority: "low" | "medium" | "high") => {
    const id = makeId("q");
    set((state) => ({
      project: {
        ...state.project,
        questions: [
          ...state.project.questions,
          { id, text, priority, relatedRequirementId: null, answered: false, answer: null },
        ],
      },
    }));
  },
  answerQuestion: (id: string, answer: string) =>
    set((state) => ({
      project: {
        ...state.project,
        questions: state.project.questions.map((q) =>
          q.id === id ? { ...q, answered: true, answer } : q
        ),
      },
    })),
  updateReadiness: (readiness: Project["readiness"]) =>
    set((state) => ({ project: { ...state.project, readiness } })),
  setBrief: (brief: string) =>
    set((state) => ({ project: { ...state.project, brief } })),
  addImpact: (impact: Project["impacts"][number]) =>
    set((state) => ({
      project: { ...state.project, impacts: [...state.project.impacts, impact] },
    })),
  addScopeChange: (scopeChange: Project["scopeChanges"][number]) =>
    set((state) => ({
      project: { ...state.project, scopeChanges: [...state.project.scopeChanges, scopeChange] },
    })),
  runAnalysis: async (mode: "local" | "ai-assisted" = "local") => {
    set({ analysisLoading: true });
    const state = get();
    type AiCandidate = {
      title: string;
      description: string;
      category: string;
      sourceQuote: string;
      modality: string;
      responsibleParty: string;
      semanticKey: string;
    };
    let aiCandidates: AiCandidate[] = [];
    if (mode === "ai-assisted") {
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientRequest: state.project.clientRequest,
            mode: "ai-assisted",
          }),
        });
        if (res.ok) {
          const data = await res.json();
          aiCandidates = data.candidates ?? [];
        }
      } catch {
        // AI unavailable: fall back to local analysis silently.
      }
    }
    const category = normalizeCategory(state.project.category, state.project.clientRequest);
    const input: AnalysisInput = {
      clientRequest: state.project.clientRequest,
      requirements: state.project.requirements,
      approvedClarifications: new Map(
        state.project.questions
          .filter((q) => q.answered && q.answer !== null)
          .map((q) => [q.id, q.answer!])
      ),
      previousVersion: state.project.currentVersionId
        ? {
            id: state.project.currentVersionId,
            projectId: state.project.id,
            name: state.project.name,
            brief: state.project.brief,
            createdAt: state.project.createdAt,
            requirements: state.project.requirements,
          }
        : null,
      category,
      ruleConfig: state.ruleConfig,
    };
    const { result, mode: actualMode } = await runHybridAnalysis(input, mode, aiCandidates);
    set({ analysisLoading: false, analysisResult: result, analysisMode: actualMode });
    return result;
  },
  applyAnalysis: (result: AnalysisResult) =>
    set((state) => {
      const requirements: Requirement[] = result.requirements.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        category: state.project.category ?? "General",
        classification: r.classification,
        originalQuote: r.evidence[0]?.text ?? null,
        sourceReference: r.evidence[0]?.source ?? "rule-based analysis",
        essential: r.essential,
        disposition: r.disposition ?? "UNDECIDED",
        approved: r.classification === "CONFIRMED",
        origin: (r.origin === "rule" ? "manual" : r.origin) as Requirement["origin"],
        semanticDecisionKey: r.semanticDecisionKey ?? null,
      }));
      const dependencies = result.dependencies.map((d) => ({
        id: d.id,
        fromRequirementId: d.fromRequirementId,
        toRequirementId: d.toRequirementId,
        type: d.type,
      }));
      const conflicts = result.conflicts.map((c) => ({
        id: c.id,
        requirementIdA: c.requirementIdA,
        requirementIdB: c.requirementIdB,
        description: c.description,
      }));
      const questions = result.questions.map((q) => ({
        id: q.id,
        text: q.text,
        priority: q.priority,
        relatedRequirementId: q.relatedRequirementIds[0] ?? null,
        answered: q.resolutionStatus === "resolved",
        answer: q.resolutionStatus === "resolved" ? "" : null,
      }));
      const impacts = result.impacts.map((i) => ({
        id: i.id,
        area: i.dimension,
        level: i.level,
        description: i.explanation,
      }));
const scopeChanges = result.scopeChanges.map((s) => ({
id: s.id,
description: s.proposedValue ?? "",
trigger: s.type,
impact: s.potentialImpact,
approved: s.approved,
}));
const evidence = result.evidence.map((span, index) => ({
id: `ev_${index}`,
text: span.text,
source: span.source,
requirementId:
  requirements.find((r) => r.originalQuote === span.text)?.id ?? null,
}));
return {
analysisResult: result,
project: {
...state.project,
requirements,
evidence,
dependencies,
conflicts,
questions,
impacts,
scopeChanges,
readiness: result.readiness,
},
};
    }),
  acceptScopeChange: (id: string) =>
    set((state) => ({
      project: {
        ...state.project,
        scopeChanges: state.project.scopeChanges.map((s) =>
          s.id === id ? { ...s, approved: true } : s
        ),
      },
    })),
  rejectScopeChange: (id: string) =>
    set((state) => ({
      project: {
        ...state.project,
        scopeChanges: state.project.scopeChanges.map((s) =>
          s.id === id ? { ...s, approved: false } : s
        ),
      },
    })),
  saveProject: async () => {
    const state = get();
    if (!state.user) return;
    const data: ProjectData = {
      name: state.project.name,
      category: state.project.category,
      clientRequest: state.project.clientRequest,
      createdAt: state.project.createdAt,
      updatedAt: new Date().toISOString(),
      archived: state.project.archived,
      ownerId: state.user.id,
      requirements: state.project.requirements,
      evidence: state.project.evidence,
      dependencies: state.project.dependencies,
      conflicts: state.project.conflicts,
      questions: state.project.questions,
      impacts: state.project.impacts,
      scopeChanges: state.project.scopeChanges,
      readiness: state.project.readiness,
      brief: state.project.brief,
      currentVersionId: state.project.currentVersionId,
    };
    const validated = ProjectDataSchema.safeParse(data);
    if (!validated.success) throw new Error("Invalid project data");
    if (state.project.id) {
      try {
        const version = await saveVersion({
          projectId: state.project.id,
          userId: state.user.id,
          snapshot: data,
          changeSummary: null,
          ruleVersion: null,
          expectedRevision: state.project.revision,
        });
        set((s) => ({
          project: {
            ...s.project,
            updatedAt: data.updatedAt,
            revision: version,
            currentVersionId: s.project.currentVersionId ?? String(version),
          },
        }));
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        // Revision conflict: preserve unsaved work, surface to UI.
        if (message.includes("Revision conflict")) {
          throw new Error("REVISION_CONFLICT");
        }
        throw err;
      }
    } else {
      const created = await createProject({
        userId: state.user.id,
        name: data.name,
        category: data.category,
        clientRequest: data.clientRequest,
        projectData: data,
      });
      set((s) => ({ project: { ...s.project, id: created.id, createdAt: created.created_at, updatedAt: created.updated_at, revision: created.revision } }));
    }
  },
  loadProject: async (id: string) => {
    const state = get();
    if (!state.user) return;
    const raw = await getProject(id, state.user.id);
    const validated = ProjectDataSchema.safeParse(raw.project_data);
    if (!validated.success) throw new Error("Invalid saved project data");
    set({
      project: {
        id: raw.id,
        name: raw.name,
        category: raw.category,
        clientRequest: raw.clientRequest,
createdAt: raw.created_at,
updatedAt: raw.updated_at,
archived: !!raw.archived_at,
revision: raw.revision ?? 1,
ownerId: raw.user_id,
        requirements: validated.data.requirements,
        evidence: validated.data.evidence,
        dependencies: validated.data.dependencies,
        conflicts: validated.data.conflicts,
        questions: validated.data.questions,
        impacts: validated.data.impacts,
        scopeChanges: validated.data.scopeChanges,
        readiness: validated.data.readiness,
        brief: validated.data.brief,
        currentVersionId: validated.data.currentVersionId,
      },
    });
  },
  saveGuestSession: () => {
    const state = get();
    const payload = {
      project: state.project,
      timestamp: Date.now(),
    };
    try {
      sessionStorage.setItem("briefready-guest-session", JSON.stringify(payload));
    } catch {
      // sessionStorage unavailable or quota exceeded; silently ignore.
    }
  },
  restoreGuestSession: () => {
    const state = get();
    if (state.guestSessionConsent) return false;
    try {
      const raw = sessionStorage.getItem("briefready-guest-session");
      if (!raw) return false;
      const payload = JSON.parse(raw);
      if (!payload || !payload.project) return false;
      // Validate using Zod schema.
      const validated = ProjectDataSchema.safeParse(payload.project);
      if (!validated.success) return false;
      set({
        project: {
          ...validated.data,
          id: "",
          ownerId: null,
          revision: 1,
        },
        guestSessionConsent: true,
      });
      return true;
    } catch {
      return false;
    }
  },
  clearGuestSession: () => {
    try {
      sessionStorage.removeItem("briefready-guest-session");
    } catch {
      // silently ignore
    }
    set({ guestSessionConsent: false });
  },
  setGuestSessionConsent: (v) => set({ guestSessionConsent: v }),
});

export const useProjectStore: UseBoundStore<StoreApi<ProjectState>> =
  create<ProjectState>(createStore);
