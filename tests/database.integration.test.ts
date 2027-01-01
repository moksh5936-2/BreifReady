/**
 * Database integration tests for Supabase.
 *
 * These tests are EXECUTABLE against a real configured Supabase project.
 * They are skipped (clearly marked unexecuted) when credentials are absent.
 *
 * Required env:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 *   SUPABASE_TEST_SERVICE_ROLE_KEY  (optional - used only to create test users)
 *
 * Safety: these tests create their own isolated users and projects and delete
 * them afterwards. Never run against production data.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const ANON = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const SERVICE = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY ?? "";

const configured = Boolean(URL && ANON);

const describeIf = configured ? describe : describe.skip;

let anon: SupabaseClient;
let admin: SupabaseClient | null = null;

type TestUser = { id: string; email: string; password: string; client: SupabaseClient };

let userA: TestUser;
let userB: TestUser;

async function makeUser(tag: string): Promise<TestUser> {
  const email = `briefready-test-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
  const password = `Test-${Math.random().toString(36).slice(2)}!Aa1`;
  const client = createClient(URL, ANON);

  // Use admin API to create a confirmed user when service role is available.
  if (admin) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    return { id: data.user!.id, email, password, client };
  }

  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw error;
  if (!data.user) throw new Error("signUp returned no user");
  return { id: data.user.id, email, password, client };
}

async function signIn(user: TestUser) {
  const { error } = await user.client.auth.signInWithPassword({
    email: user.email,
    password: user.password,
  });
  if (error) throw error;
  const { data } = await user.client.auth.getUser();
  return data.user;
}

const sampleData = (overrides: Record<string, unknown> = {}) => ({
  name: "Integration Test Project",
  category: "appointment-booking-system",
  clientRequest: "Customers must pay a deposit when booking.",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  archived: false,
  ownerId: null,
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
  ...overrides,
});

describeIf("Supabase database integration", () => {
  beforeAll(async () => {
    anon = createClient(URL, ANON);
    if (SERVICE) {
      admin = createClient(URL, SERVICE);
    }
    userA = await makeUser("a");
    userB = await makeUser("b");
    await signIn(userA);
    await signIn(userB);
  });

  afterAll(async () => {
    if (admin) {
      if (userA?.id) await admin.auth.admin.deleteUser(userA.id);
      if (userB?.id) await admin.auth.admin.deleteUser(userB.id);
    }
  });

  it("creates a project and loads it back", async () => {
    const { data, error } = await userA.client
      .from("projects")
      .insert({
        user_id: userA.id,
        name: "Integration Create",
        category: "appointment-booking-system",
        original_request: "Test request",
        project_data: sampleData(),
        schema_version: "1",
        revision: 1,
      })
      .select()
      .single();
    expect(error).toBeNull();
    expect(data).toBeTruthy();

    const { data: loaded, error: loadErr } = await userA.client
      .from("projects")
      .select("*")
      .eq("id", data.id)
      .single();
    expect(loadErr).toBeNull();
    expect(loaded.id).toBe(data.id);
    expect(loaded.name).toBe("Integration Create");

    await userA.client.from("projects").delete().eq("id", data.id);
  });

  it("updates a project", async () => {
    const { data } = await userA.client
      .from("projects")
      .insert({
        user_id: userA.id,
        name: "Update Target",
        original_request: "x",
        project_data: sampleData(),
      })
      .select()
      .single();

    const { error } = await userA.client
      .from("projects")
      .update({ name: "Updated Name" })
      .eq("id", data.id)
      .eq("user_id", userA.id);
    expect(error).toBeNull();

    const { data: reloaded } = await userA.client
      .from("projects")
      .select("name")
      .eq("id", data.id)
      .single();
    expect(reloaded!.name).toBe("Updated Name");

    await userA.client.from("projects").delete().eq("id", data.id);
  });

  it("archives and restores consistently (archived flag matches archived_at)", async () => {
    const { data } = await userA.client
      .from("projects")
      .insert({
        user_id: userA.id,
        name: "Archive Target",
        original_request: "x",
        project_data: sampleData(),
      })
      .select()
      .single();

    const now = new Date().toISOString();
    await userA.client
      .from("projects")
      .update({ archived: true, archived_at: now })
      .eq("id", data.id);

    let { data: reloaded } = await userA.client
      .from("projects")
      .select("archived, archived_at")
      .eq("id", data.id)
      .single();
    expect(reloaded!.archived).toBe(true);
    expect(reloaded!.archived_at).not.toBeNull();

    await userA.client
      .from("projects")
      .update({ archived: false, archived_at: null })
      .eq("id", data.id);

    ({ data: reloaded } = await userA.client
      .from("projects")
      .select("archived, archived_at")
      .eq("id", data.id)
      .single());
    expect(reloaded!.archived).toBe(false);
    expect(reloaded!.archived_at).toBeNull();

    await userA.client.from("projects").delete().eq("id", data.id);
  });

  it("enforces ownership: user B cannot read user A's project", async () => {
    const { data } = await userA.client
      .from("projects")
      .insert({
        user_id: userA.id,
        name: "Ownership Target",
        original_request: "x",
        project_data: sampleData(),
      })
      .select()
      .single();

    const { data: rows } = await userB.client
      .from("projects")
      .select("*")
      .eq("id", data.id);
    expect((rows ?? []).length).toBe(0);

    await userA.client.from("projects").delete().eq("id", data.id);
  });

  it("blocks anonymous access entirely", async () => {
    const { data: rows, error } = await anon
      .from("projects")
      .select("*")
      .limit(1);
    // RLS should either return an error or zero rows.
    if (error) {
      expect(error).toBeTruthy();
    } else {
      expect((rows ?? []).length).toBe(0);
    }
  });

  it("save_project_version creates a snapshot and bumps revision", async () => {
    const { data: proj } = await userA.client
      .from("projects")
      .insert({
        user_id: userA.id,
        name: "Version Test",
        original_request: "x",
        project_data: sampleData(),
      })
      .select()
      .single();

    const { data: version, error } = await userA.client.rpc("save_project_version", {
      p_project_id: proj.id,
      p_user_id: userA.id,
      p_snapshot: sampleData({ brief: "v1" }),
      p_change_summary: "initial",
      p_rule_version: "1",
      p_expected_revision: 1,
    });
    expect(error).toBeNull();
    expect(version).toBe(1);

    const { data: versions } = await userA.client
      .from("project_versions")
      .select("*")
      .eq("project_id", proj.id);
    expect((versions ?? []).length).toBe(1);
    expect(versions![0].snapshot.brief).toBe("v1");

    await userA.client.from("projects").delete().eq("id", proj.id);
  });

  it("rejects stale revision (optimistic concurrency)", async () => {
    const { data: proj } = await userA.client
      .from("projects")
      .insert({
        user_id: userA.id,
        name: "Stale Revision",
        original_request: "x",
        project_data: sampleData(),
      })
      .select()
      .single();

    await userA.client.rpc("save_project_version", {
      p_project_id: proj.id,
      p_user_id: userA.id,
      p_snapshot: sampleData(),
      p_change_summary: null,
      p_rule_version: null,
      p_expected_revision: 1,
    });

    const { error } = await userA.client.rpc("save_project_version", {
      p_project_id: proj.id,
      p_user_id: userA.id,
      p_snapshot: sampleData(),
      p_change_summary: null,
      p_rule_version: null,
      p_expected_revision: 1, // stale
    });
    expect(error).toBeTruthy();

    await userA.client.from("projects").delete().eq("id", proj.id);
  });

  it("rejects save_project_version for another owner", async () => {
    const { data: proj } = await userA.client
      .from("projects")
      .insert({
        user_id: userA.id,
        name: "Cross Owner",
        original_request: "x",
        project_data: sampleData(),
      })
      .select()
      .single();

    const { error } = await userB.client.rpc("save_project_version", {
      p_project_id: proj.id,
      p_user_id: userA.id,
      p_snapshot: sampleData(),
      p_change_summary: null,
      p_rule_version: null,
      p_expected_revision: 1,
    });
    expect(error).toBeTruthy();

    await userA.client.from("projects").delete().eq("id", proj.id);
  });

  it("prevents duplicate version numbers by unique constraint", async () => {
    const { data: proj } = await userA.client
      .from("projects")
      .insert({
        user_id: userA.id,
        name: "Duplicate Version",
        original_request: "x",
        project_data: sampleData(),
      })
      .select()
      .single();

    await userA.client.from("project_versions").insert({
      project_id: proj.id,
      version_number: 1,
      snapshot: sampleData(),
    });

    const { error } = await userA.client.from("project_versions").insert({
      project_id: proj.id,
      version_number: 1,
      snapshot: sampleData(),
    });
    expect(error).toBeTruthy();

    await userA.client.from("projects").delete().eq("id", proj.id);
  });

  it("preserves project state after failed version save (rollback)", async () => {
    const { data: proj } = await userA.client
      .from("projects")
      .insert({
        user_id: userA.id,
        name: "Rollback Target",
        original_request: "x",
        project_data: sampleData(),
      })
      .select()
      .single();

    // Attempt a stale save that should fail and leave state untouched.
    await userA.client.rpc("save_project_version", {
      p_project_id: proj.id,
      p_user_id: userA.id,
      p_snapshot: sampleData(),
      p_change_summary: null,
      p_rule_version: null,
      p_expected_revision: 999,
    });

    const { data: after } = await userA.client
      .from("projects")
      .select("revision")
      .eq("id", proj.id)
      .single();
    expect(after!.revision).toBe(1);

    await userA.client.from("projects").delete().eq("id", proj.id);
  });

  it("enforces snapshot immutability (versions are append-only)", async () => {
    const { data: proj } = await userA.client
      .from("projects")
      .insert({
        user_id: userA.id,
        name: "Immutability",
        original_request: "x",
        project_data: sampleData(),
      })
      .select()
      .single();

    await userA.client.rpc("save_project_version", {
      p_project_id: proj.id,
      p_user_id: userA.id,
      p_snapshot: sampleData({ brief: "original" }),
      p_change_summary: null,
      p_rule_version: null,
      p_expected_revision: 1,
    });

    const { data: ver } = await userA.client
      .from("project_versions")
      .select("id")
      .eq("project_id", proj.id)
      .single();

    // Try to mutate the snapshot. RLS has no UPDATE policy for project_versions,
    // so this must not succeed.
    await userA.client
      .from("project_versions")
      .update({ snapshot: sampleData({ brief: "tampered" }) })
      .eq("id", ver!.id);

    const { data: verAfter } = await userA.client
      .from("project_versions")
      .select("snapshot")
      .eq("id", ver!.id)
      .single();
    expect(verAfter!.snapshot.brief).toBe("original");

    await userA.client.from("projects").delete().eq("id", proj.id);
  });
});
