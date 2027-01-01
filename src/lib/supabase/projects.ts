import { getSupabaseClient } from "./client";
import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Persisted project data schema                                      */
/* ------------------------------------------------------------------ */

const RequirementSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  category: z.string(),
  classification: z.enum(["CONFIRMED", "UNCLEAR", "MISSING"]),
  disposition: z.enum(["INCLUDED", "EXCLUDED", "DEFERRED", "UNDECIDED"]),
  originalQuote: z.string().nullable(),
  sourceReference: z.string().nullable(),
  essential: z.boolean(),
  approved: z.boolean(),
  origin: z.enum(["manual", "ai", "client"]),
  semanticDecisionKey: z.string().nullable().optional(),
  requirementType: z.string().nullable().optional(),
  responsibility: z.string().nullable().optional(),
  manuallyEdited: z.boolean().optional(),
});

const EvidenceSchema = z.object({
  id: z.string(),
  text: z.string(),
  source: z.string(),
  requirementId: z.string().nullable(),
});

const DependencySchema = z.object({
  id: z.string(),
  fromRequirementId: z.string(),
  toRequirementId: z.string(),
  type: z.enum([
    "requires",
    "dependsOn",
    "relatesTo",
    "affects",
    "conflictsWith",
  ]),
});

const ConflictSchema = z.object({
  id: z.string(),
  requirementIdA: z.string(),
  requirementIdB: z.string(),
  description: z.string(),
});

const QuestionSchema = z.object({
  id: z.string(),
  text: z.string(),
  priority: z.enum(["low", "medium", "high"]),
  relatedRequirementId: z.string().nullable(),
  answered: z.boolean(),
  answer: z.string().nullable(),
  decisionId: z.string().nullable().optional(),
  semanticDecisionKey: z.string().nullable().optional(),
  answerType: z.string().nullable().optional(),
  options: z.array(z.string()).optional(),
  reason: z.string().nullable().optional(),
  resolutionStatus: z.string().nullable().optional(),
  previousAnswer: z.string().nullable().optional(),
  answeredAt: z.string().nullable().optional(),
});

const ImpactSchema = z.object({
  id: z.string(),
  area: z.string(),
  level: z.enum(["LOW", "MEDIUM", "HIGH", "UNKNOWN"]),
  description: z.string(),
});

const ScopeChangeSchema = z.object({
  id: z.string(),
  description: z.string(),
  trigger: z.string(),
  impact: z.enum(["LOW", "MEDIUM", "HIGH", "UNKNOWN"]),
  approved: z.boolean(),
  status: z.string().nullable().optional(),
  kind: z.string().nullable().optional(),
  requirementId: z.string().nullable().optional(),
  affectedRequirementIds: z.array(z.string()).optional(),
  requirementTitle: z.string().nullable().optional(),
  previousDisposition: z.string().nullable().optional(),
  proposedDisposition: z.string().nullable().optional(),
  evidence: z.string().nullable().optional(),
  clientMessage: z.string().nullable().optional(),
  createdAt: z.string().nullable().optional(),
});

const ReadinessSchema = z.object({
  state: z.enum(["BLOCKED", "NEEDS_CLARIFICATION", "READY_FOR_REVIEW"]),
  score: z.number(),
  blockers: z.array(z.string()),
  factors: z.array(z.string()),
  resolved: z.number().optional(),
  total: z.number().optional(),
  unresolvedQuestions: z.number().optional(),
  nextAction: z.string().optional(),
});

export const ProjectDataSchema = z.object({
  name: z.string().min(1).max(200),
  category: z.string().nullable(),
  clientRequest: z.string().max(50000),
  createdAt: z.string(),
  updatedAt: z.string(),
  archived: z.boolean(),
  ownerId: z.string().nullable(),
  requirements: z.array(RequirementSchema),
  evidence: z.array(EvidenceSchema),
  dependencies: z.array(DependencySchema),
  conflicts: z.array(ConflictSchema),
  questions: z.array(QuestionSchema),
  impacts: z.array(ImpactSchema),
  scopeChanges: z.array(ScopeChangeSchema),
  readiness: ReadinessSchema,
  brief: z.string(),
  currentVersionId: z.string().nullable(),
  baseline: z.array(RequirementSchema).nullable().optional(),
  baselineApprovedAt: z.string().nullable().optional(),
  briefOverrides: z
    .record(
      z.string(),
      z.object({ text: z.string(), sourceHash: z.string(), editedAt: z.string() }),
    )
    .nullable()
    .optional(),
  dismissedRequirementIds: z.array(z.string()).nullable().optional(),
});

export type ProjectData = z.infer<typeof ProjectDataSchema>;

/* ------------------------------------------------------------------ */
/* Persistence helpers (browser Supabase client)                      */
/* ------------------------------------------------------------------ */

export async function getSupabase() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured");
  return supabase;
}

export async function listProjects(opts: {
  userId: string;
  archived?: boolean;
  search?: string;
  limit?: number;
}): Promise<Array<{
  id: string;
  name: string;
  category: string | null;
  archived: boolean;
  created_at: string;
  updated_at: string;
  revision: number;
}>> {
  const supabase = await getSupabase();
  let q = supabase
    .from("projects")
    .select("id, name, category, archived, created_at, updated_at, revision")
    .eq("user_id", opts.userId)
    .order("updated_at", { ascending: false });
  if (opts.archived !== undefined) q = q.eq("archived", opts.archived);
  if (opts.search) q = q.ilike("name", `%${opts.search}%`);
  if (opts.limit) q = q.limit(opts.limit);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

export async function getProject(id: string, userId: string) {
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .single();
  if (error) throw error;
  return data;
}

export async function createProject(input: {
  userId: string;
  name: string;
  category: string | null;
  clientRequest: string;
  projectData: ProjectData;
}) {
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from("projects")
    .insert({
      user_id: input.userId,
      name: input.name,
      category: input.category,
      original_request: input.clientRequest,
      project_data: input.projectData,
      schema_version: "1",
      revision: 1,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateProject(input: {
  id: string;
  userId: string;
  patch: Partial<{
    name: string;
    category: string | null;
    clientRequest: string;
    project_data: ProjectData;
    revision: number;
  }>;
}) {
  const supabase = await getSupabase();
  const { data, error } = await supabase
    .from("projects")
    .update(input.patch)
    .eq("id", input.id)
    .eq("user_id", input.userId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function archiveProject(id: string, userId: string, archive: boolean) {
  const supabase = await getSupabase();
  const { error } = await supabase
    .from("projects")
    .update({
      archived: archive,
      archived_at: archive ? new Date().toISOString() : null,
    })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function deleteProject(id: string, userId: string) {
  const supabase = await getSupabase();
  const { error } = await supabase.from("projects").delete().eq("id", id).eq("user_id", userId);
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Version snapshots                                                  */
/* ------------------------------------------------------------------ */

export async function saveVersion(input: {
  projectId: string;
  userId: string;
  snapshot: ProjectData;
  changeSummary: string | null;
  ruleVersion: string | null;
  expectedRevision: number;
}) {
  const supabase = await getSupabase();
  const { data, error } = await supabase.rpc("save_project_version", {
    p_project_id: input.projectId,
    p_user_id: input.userId,
    p_snapshot: input.snapshot,
    p_change_summary: input.changeSummary,
    p_rule_version: input.ruleVersion,
    p_expected_revision: input.expectedRevision,
  });
if (error) throw error;
  return data as number;
}

export async function listVersions(projectId: string, userId: string) {
  const supabase = await getSupabase();
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", userId)
    .single();
  if (!project) throw new Error("Project not found or not accessible");
  const { data, error } = await supabase
    .from("project_versions")
    .select("id, version_number, schema_version, rule_version, created_at, change_summary")
    .eq("project_id", projectId)
    .order("version_number", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function getVersion(projectId: string, versionNumber: number, userId: string) {
  const supabase = await getSupabase();
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", userId)
    .single();
  if (!project) throw new Error("Project not found or not accessible");
  const { data, error } = await supabase
    .from("project_versions")
    .select("*")
    .eq("project_id", projectId)
    .eq("version_number", versionNumber)
    .single();
  if (error) throw error;
  return data;
}

export async function compareVersions(
  projectId: string,
  versionA: number,
  versionB: number,
  userId: string
) {
  const supabase = await getSupabase();
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", userId)
    .single();
  if (!project) throw new Error("Project not found or not accessible");
  const { data: vA, error: eA } = await supabase
    .from("project_versions")
    .select("snapshot")
    .eq("project_id", projectId)
    .eq("version_number", versionA)
    .single();
  if (eA) throw eA;
  const { data: vB, error: eB } = await supabase
    .from("project_versions")
    .select("snapshot")
    .eq("project_id", projectId)
    .eq("version_number", versionB)
    .single();
  if (eB) throw eB;
  return { a: vA.snapshot, b: vB.snapshot };
}
