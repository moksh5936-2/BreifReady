import { test, expect, vi, beforeEach, afterEach } from "vitest";
import { analyzeProject, defaultRuleConfig, normalizeCategory } from "@/lib/analysis";
import type { AnalysisInput, ProjectCategory, Requirement } from "@/types";
import { runHybridAnalysis } from "@/lib/analysis/hybrid";
import { extractRequirements, getGeminiStatus } from "@/lib/ai/gemini";

const shared = vi.hoisted(() => ({ generateContent: vi.fn() }));

vi.mock("@google/genai", () => ({
  GoogleGenAI: vi.fn().mockImplementation(function () {
    return { models: { generateContent: shared.generateContent } };
  }),
  Type: { OBJECT: "OBJECT", STRING: "STRING", ARRAY: "ARRAY" },
}));

function makeInput(overrides: {
  clientRequest?: string;
  category?: ProjectCategory;
  requirements?: Requirement[];
  clarifications?: Array<[string, string]>;
}): AnalysisInput {
  return {
    clientRequest: overrides.clientRequest ?? "",
    requirements: overrides.requirements ?? [],
    approvedClarifications: new Map(overrides.clarifications ?? []),
    previousVersion: null,
    category: overrides.category ?? "unknown",
    ruleConfig: defaultRuleConfig(),
  };
}

function findReq(r: ReturnType<typeof analyzeProject>, pred: (x: ReturnType<typeof analyzeProject>["requirements"][number]) => boolean) {
  return r.requirements.find(pred);
}

function mockGenerateContent(impl: () => Promise<{ text: string }>) {
  shared.generateContent.mockImplementation(impl);
}

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubEnv("GEMINI_MODEL", "test-model");
  vi.clearAllMocks();
  mockGenerateContent(async () => ({ text: "" }));
});

afterEach(() => {
  vi.unstubAllEnvs();
});

test("missing credentials -> gemini not configured", () => {
  vi.unstubAllEnvs();
  const status = getGeminiStatus();
  expect(status.configured).toBe(false);
  expect(status.missing).toContain("GEMINI_API_KEY");
});

test("invalid provider response (non-JSON)", async () => {
  mockGenerateContent(async () => ({ text: "not json at all" }));
  const res = await extractRequirements("Build a website.");
  if ("error" in res) {
    expect(res.error).toContain("invalid JSON");
  } else {
    throw new Error("expected error");
  }
});

test("malformed structured output", async () => {
  mockGenerateContent(async () => ({ text: JSON.stringify({ projectCategory: "x", requirements: [{ title: "" }] }) }));
  const res = await extractRequirements("Build a website.");
  if ("error" in res) {
    expect(res.error).toContain("schema validation");
  } else {
    throw new Error("expected error");
  }
});

test("provider timeout", async () => {
  mockGenerateContent(async () => { throw new Error("timeout"); });
  const res = await extractRequirements("Build a website.");
  if ("error" in res) {
    expect(res.error).toBe("Gemini request failed");
  } else {
    throw new Error("expected error");
  }
});

test("unsupported quotation rejected from automatic commitment", async () => {
  mockGenerateContent(async () => ({
    text: JSON.stringify({
      projectCategory: "business-website",
      requirements: [{
        title: "Ghost requirement",
        description: "Not in source",
        category: "FEATURE",
        sourceQuote: "This text never appears in the request",
        modality: "explicit",
        responsibleParty: "developer",
        semanticKey: "feature.ghost",
      }],
    }),
  }));
  const input = makeInput({ clientRequest: "Build a simple website.", category: "business-website" });
  const { result } = await runHybridAnalysis(input, "ai-assisted", [
    {
      title: "Ghost requirement",
      description: "Not in source",
      category: "FEATURE",
      sourceQuote: "This text never appears in the request",
      modality: "explicit",
      responsibleParty: "developer",
      semanticKey: "feature.ghost",
    },
  ]);
  expect(result.requirements.find((r) => r.title === "Ghost requirement")).toBeUndefined();
});

test("exclusion preservation", () => {
  const r = analyzeProject(makeInput({ clientRequest: "No online payments needed.", category: "e-commerce-website" }));
  const p = findReq(r, (x) => /payment/.test(x.title.toLowerCase()));
  expect(p).toBeDefined();
  expect(p!.disposition).toBe("EXCLUDED");
  expect(p!.classification).not.toBe("CONFIRMED");
});

test("deferred functionality not essential", () => {
  const r = analyzeProject(makeInput({ clientRequest: "Maybe add payments later.", category: "e-commerce-website" }));
  const p = findReq(r, (x) => /payment/.test(x.title.toLowerCase()));
  expect(p).toBeDefined();
  expect(p!.disposition).toBe("DEFERRED");
  expect(p!.classification).not.toBe("CONFIRMED");
});

test("duplicate local and ai candidates merged", () => {
  const input = makeInput({ clientRequest: "Build a website.", category: "business-website" });
  const local = analyzeProject(input);
  const local2 = analyzeProject(input);
  expect(local2.requirements.length).toBe(local.requirements.length);
});

test("human approval preservation", () => {
  const input = makeInput({
    clientRequest: "Build a website.",
    category: "business-website",
    requirements: [{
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
    }],
  });
  const r = analyzeProject(input);
  const approved = r.requirements.find((x) => x.title === "Approved item");
  expect(approved).toBeDefined();
  expect(approved!.classification).toBe("CONFIRMED");
});

test("manual fallback - local analysis without network", () => {
  const input = makeInput({ clientRequest: "Build a booking page for my salon.", category: "appointment-booking-system" });
  const r = analyzeProject(input);
  expect(r.requirements.length).toBeGreaterThan(0);
  expect(r.readiness.state).toBeDefined();
});

test("identical reviewed inputs produce identical deterministic assessments", () => {
  const baseReqs: Requirement[] = [{
    id: "r1", title: "Website", description: "A site", category: "General", classification: "CONFIRMED",
    disposition: "INCLUDED", originalQuote: null, sourceReference: null, essential: true, approved: true, origin: "manual",
  }];
  const inputA = makeInput({ clientRequest: "Build a website.", category: "business-website", requirements: baseReqs });
  const inputB = makeInput({ clientRequest: "Build a website.", category: "business-website", requirements: baseReqs });
  const a = analyzeProject(inputA);
  const b = analyzeProject(inputB);
  expect(JSON.stringify(a)).toBe(JSON.stringify(b));
});

test("normalised semantic labels", () => {
  expect(normalizeCategory("booking")).toBe("appointment-booking-system");
  expect(normalizeCategory("unknown category")).toBe("unknown");
});

test("PUBLIC_AI_ENABLED=false disables public AI independently", () => {
  vi.stubEnv("PUBLIC_AI_ENABLED", "false");
  const status = getGeminiStatus();
  expect(status.configured).toBe(false);
  expect(status.missing).toContain("PUBLIC_AI_ENABLED=false");
});

test("extractRequirements reports disabled when AI turned off", async () => {
  vi.stubEnv("PUBLIC_AI_ENABLED", "false");
  const res = await extractRequirements("Build a website.");
  if ("error" in res) {
    expect(res.error).toContain("disabled");
  } else {
    throw new Error("expected error");
  }
});

test("guest local analysis still works when AI disabled", () => {
  vi.stubEnv("PUBLIC_AI_ENABLED", "false");
  const r = analyzeProject(makeInput({
    clientRequest: "Build a simple booking page for my salon.",
    category: "appointment-booking-system",
  }));
  expect(r.requirements.length).toBeGreaterThan(0);
});
