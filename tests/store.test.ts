import { describe, it, expect, beforeEach, test } from "vitest";
import { useProjectStore } from "@/store/projectStore";
import { type StoreApi } from "zustand/vanilla";
import { EMPTY_PROJECT } from "@/types";
import { type ProjectState } from "@/store/projectStore";

const store: StoreApi<ProjectState> =
  useProjectStore as unknown as StoreApi<ProjectState>;

function act(fn: () => void) {
  fn();
}

describe("project store", () => {
  beforeEach(() => {
    store.setState({ project: EMPTY_PROJECT });
  });

  it("adds and removes requirements", () => {
    const { addRequirement, removeRequirement } = store.getState();
    act(() =>
      addRequirement({
        title: "Login",
        description: "Users can log in",
        category: "Auth",
        classification: "UNCLEAR",
        originalQuote: null,
        sourceReference: null,
        essential: true,
        approved: false,
        disposition: "UNDECIDED",
        origin: "manual",
      })
    );
    expect(store.getState().project.requirements).toHaveLength(1);
    const id = store.getState().project.requirements[0].id;
    act(() => removeRequirement(id));
    expect(store.getState().project.requirements).toHaveLength(0);
  });

  it("classifies a requirement", () => {
    const { addRequirement, classifyRequirement } = store.getState();
    act(() =>
      addRequirement({
        title: "Login",
        description: "d",
        category: "Auth",
        classification: "UNCLEAR",
        originalQuote: null,
        sourceReference: null,
        essential: true,
        approved: false,
        disposition: "UNDECIDED",
        origin: "manual",
      })
    );
    const id = store.getState().project.requirements[0].id;
    act(() => classifyRequirement(id, "CONFIRMED"));
    expect(store.getState().project.requirements[0].classification).toBe("CONFIRMED");
  });

  it("toggles essential and approved", () => {
    const { addRequirement, toggleEssential, toggleApproved } = store.getState();
    act(() =>
      addRequirement({
        title: "Login",
        description: "d",
        category: "Auth",
        classification: "UNCLEAR",
        originalQuote: null,
        sourceReference: null,
        essential: false,
        approved: false,
        disposition: "UNDECIDED",
        origin: "manual",
      })
    );
    const id = store.getState().project.requirements[0].id;
    act(() => toggleEssential(id));
    act(() => toggleApproved(id));
    const req = store.getState().project.requirements[0];
    expect(req.essential).toBe(true);
    expect(req.approved).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* Round-trip persistence tests                                       */
/* ------------------------------------------------------------------ */

import { ProjectDataSchema } from "@/lib/supabase/projects";

test("ProjectDataSchema round-trip preserves all project fields", () => {
  const projectData = {
    name: "Test Project",
    category: "appointment-booking-system",
    clientRequest: "Build a booking page.",
    createdAt: "2027-01-01T00:00:00Z",
    updatedAt: "2027-01-01T00:00:00Z",
    archived: false,
    ownerId: "user_123",
    requirements: [
      {
        id: "req_1",
        title: "Booking page",
        description: "A page for booking appointments",
        category: "FEATURE",
        classification: "CONFIRMED",
        disposition: "INCLUDED",
        originalQuote: "booking page",
        sourceReference: "client request",
        essential: true,
        approved: true,
        origin: "manual",
        semanticDecisionKey: "booking.method",
      },
    ],
    evidence: [
      {
        id: "ev_1",
        text: "booking page",
        source: "client request",
        requirementId: "req_1",
      },
    ],
    dependencies: [
      {
        id: "dep_1",
        fromRequirementId: "req_1",
        toRequirementId: "req_2",
        type: "requires",
      },
    ],
    conflicts: [
      {
        id: "conf_1",
        requirementIdA: "req_1",
        requirementIdB: "req_2",
        description: "Test conflict",
      },
    ],
    questions: [
      {
        id: "q_1",
        text: "Test question?",
        priority: "high",
        relatedRequirementId: "req_1",
        answered: true,
        answer: "Yes",
      },
    ],
    impacts: [
      {
        id: "imp_1",
        area: "Development effort",
        level: "MEDIUM",
        description: "Test impact",
      },
    ],
    scopeChanges: [
      {
        id: "sc_1",
        description: "Test scope change",
        trigger: "MODIFIED",
        impact: "MEDIUM",
        approved: false,
      },
    ],
    readiness: {
      state: "READY_FOR_REVIEW",
      score: 100,
      blockers: [],
      factors: ["All decisions resolved"],
    },
    brief: "Test brief content",
    currentVersionId: "v_1",
    schema_version: "1",
  };

  const validated = ProjectDataSchema.safeParse(projectData);
  expect(validated.success).toBe(true);
  if (validated.success) {
    expect(validated.data.name).toBe("Test Project");
    expect(validated.data.clientRequest).toBe("Build a booking page.");
    expect(validated.data.requirements).toHaveLength(1);
    expect(validated.data.requirements[0].title).toBe("Booking page");
    expect(validated.data.requirements[0].classification).toBe("CONFIRMED");
    expect(validated.data.requirements[0].approved).toBe(true);
    expect(validated.data.evidence).toHaveLength(1);
    expect(validated.data.questions).toHaveLength(1);
    expect(validated.data.questions[0].answered).toBe(true);
    expect(validated.data.scopeChanges).toHaveLength(1);
    expect(validated.data.readiness.state).toBe("READY_FOR_REVIEW");
    expect(validated.data.brief).toBe("Test brief content");
    expect(validated.data.currentVersionId).toBe("v_1");
  }
});

test("ProjectDataSchema preserves schema version and metadata", () => {
  const projectData = {
    ...EMPTY_PROJECT,
    name: "Metadata Test",
    category: "business-website",
    clientRequest: "Original request text",
    createdAt: "2027-01-01T00:00:00Z",
    updatedAt: "2027-01-02T00:00:00Z",
    archived: false,
    ownerId: "user_456",
    revision: 3,
    currentVersionId: "v_3",
  };

  const validated = ProjectDataSchema.safeParse(projectData);
  expect(validated.success).toBe(true);
  if (validated.success) {
    expect(validated.data.ownerId).toBe("user_456");
    expect(validated.data.currentVersionId).toBe("v_3");
    expect(validated.data.clientRequest).toBe("Original request text");
  }
});

test("ProjectDataSchema rejects missing required fields", () => {
  const invalid = { ...EMPTY_PROJECT, name: "" };
  const validated = ProjectDataSchema.safeParse(invalid);
  expect(validated.success).toBe(false);
});

test("ProjectDataSchema preserves human approvals and dispositions", () => {
  const projectData = {
    ...EMPTY_PROJECT,
    name: "Approval Test",
    requirements: [
      {
        id: "req_1",
        title: "Approved item",
        description: "d",
        category: "General",
        classification: "CONFIRMED",
        disposition: "INCLUDED",
        originalQuote: null,
        sourceReference: null,
        essential: true,
        approved: true,
        origin: "manual",
      },
      {
        id: "req_2",
        title: "Excluded item",
        description: "d",
        category: "General",
        classification: "MISSING",
        disposition: "EXCLUDED",
        originalQuote: null,
        sourceReference: null,
        essential: false,
        approved: false,
        origin: "manual",
      },
      {
        id: "req_3",
        title: "Deferred item",
        description: "d",
        category: "General",
        classification: "UNCLEAR",
        disposition: "DEFERRED",
        originalQuote: null,
        sourceReference: null,
        essential: false,
        approved: false,
        origin: "manual",
      },
    ],
  };

  const validated = ProjectDataSchema.safeParse(projectData);
  expect(validated.success).toBe(true);
  if (validated.success) {
    const approved = validated.data.requirements.find((r) => r.approved);
    expect(approved).toBeDefined();
    expect(approved!.title).toBe("Approved item");

    const excluded = validated.data.requirements.find((r) => r.disposition === "EXCLUDED");
    expect(excluded).toBeDefined();
    expect(excluded!.title).toBe("Excluded item");

    const deferred = validated.data.requirements.find((r) => r.disposition === "DEFERRED");
    expect(deferred).toBeDefined();
    expect(deferred!.title).toBe("Deferred item");
  }
});
