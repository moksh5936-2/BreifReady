import { describe, it, expect, beforeEach } from "vitest";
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
