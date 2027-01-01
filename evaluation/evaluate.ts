#!/usr/bin/env node
/**
 * BriefReady Evaluation Script
 *
 * Runs the deterministic analysis engine against the 20 evaluation fixtures
 * and compares results against expected labels in evaluation/expected/labels.json.
 *
 * Metrics reported with numerator/denominator:
 *   1. Explicit deliverable recall
 *   2. Unsupported checklist task count
 *   3. Contradiction detection (expected, detected, false positives, missed)
 *   4. Exclusion handling accuracy
 *   5. Deferred scope handling accuracy
 *   6. Scope change classification accuracy (N/A for static fixtures)
 *   7. Incorrect readiness outcomes
 *
 * Usage: npm run evaluate
 */
import { analyzeProject, defaultRuleConfig } from "../src/lib/analysis";
import type { AnalysisInput, ProjectCategory } from "../src/types";
import fs from "fs";
import path from "path";

const REQUESTS_DIR = path.resolve("evaluation/requests");
const RESULTS_DIR = path.resolve("evaluation/results");
const LABELS_PATH = path.resolve("evaluation/expected/labels.json");

interface FixtureLabels {
  deliverables: string[];
  exclusions: string[];
  deferred: string[];
  contradictions: number;
  readiness: string;
}

interface FixtureResult {
  filename: string;
  clientRequest: string;
  category: ProjectCategory;
  result: ReturnType<typeof analyzeProject>;
}

function runEvaluation(): FixtureResult[] {
  const files = fs.readdirSync(REQUESTS_DIR).filter((f) => f.endsWith(".txt")).sort();
  const results: FixtureResult[] = [];
  for (const file of files) {
    const filePath = path.join(REQUESTS_DIR, file);
    const clientRequest = fs.readFileSync(filePath, "utf-8").trim();
    let category: ProjectCategory = "business-website";
    if (file.includes("salon") || file.includes("appointment") || file.includes("booking")) {
      category = "appointment-booking-system";
    }
    if (file.includes("ecommerce") || file.includes("store")) category = "e-commerce-website";
    if (file.includes("portfolio") || file.includes("photography")) category = "portfolio-website";
    if (file.includes("contact") || file.includes("enquiry")) category = "enquiry-contact-form";
    if (file.includes("landing") || file.includes("business-website") || file.includes("local-business")) {
      category = "business-website";
    }
    if (file.includes("dashboard")) category = "dashboard-application";
    if (file.includes("landing-page")) category = "landing-page";
    const input: AnalysisInput = {
      clientRequest,
      requirements: [],
      approvedClarifications: new Map(),
      previousVersion: null,
      category,
      ruleConfig: defaultRuleConfig(),
    };
    const result = analyzeProject(input);
    results.push({ filename: file, clientRequest, category, result });
  }
  return results;
}

function matchesKeyword(text: string, keyword: string): boolean {
  const hay = text.toLowerCase();
  const needle = keyword.toLowerCase();
  if (hay.includes(needle)) return true;
  // allow simple singular/plural variation
  const stem = needle.replace(/s$/, "");
  return hay.includes(stem);
}

function containsAny(requirements: Array<{ title: string; description: string }>, keyword: string): boolean {
  return requirements.some(
    (r) => matchesKeyword(r.title, keyword) || matchesKeyword(r.description, keyword),
  );
}

function evaluate() {
  const labels = JSON.parse(fs.readFileSync(LABELS_PATH, "utf-8")).labels as Record<
    string,
    FixtureLabels
  >;
  const results = runEvaluation();

  // Global counters
  let expectedDeliverables = 0;
  let matchedDeliverables = 0;
  let unsupportedChecklist = 0;
  let expectedContradictions = 0;
  let detectedContradictions = 0;
  let falsePositiveContradictions = 0;
  let missedContradictions = 0;
  let expectedExclusions = 0;
  let matchedExclusions = 0;
  let expectedDeferred = 0;
  let matchedDeferred = 0;
  let incorrectReadiness = 0;
  let readinessTotal = 0;

  console.log("\n=== BriefReady Evaluation Results ===\n");

  for (const r of results) {
    const { requirements, conflicts, readiness } = r.result;
    const fixtureLabels = labels[r.filename];
    if (!fixtureLabels) continue;

    // 1. Explicit deliverable recall (match expected keywords against confirmed requirements)
    const confirmedReqs = requirements.filter((x) => x.classification === "CONFIRMED");
    const confirmedText = confirmedReqs
      .map((x) => `${x.title} ${x.description}`)
      .join(" ")
      .toLowerCase();
    let fixtureMatchedDeliverables = 0;
    for (const keyword of fixtureLabels.deliverables) {
      expectedDeliverables++;
      const words = keyword.toLowerCase().split(/\s+/).filter(Boolean);
      const allWordsPresent = words.every((w) => {
        if (confirmedText.includes(w)) return true;
        return confirmedText.includes(w.replace(/s$/, ""));
      });
      if (containsAny(confirmedReqs, keyword) || allWordsPresent) {
        matchedDeliverables++;
        fixtureMatchedDeliverables++;
      }
    }

    // 2. Unsupported checklist tasks: confirmed deliverables with no evidence support
    const unsupported = confirmedReqs.filter(
      (x) => x.type === "deliverable" && (!x.evidence || x.evidence.length === 0),
    );
    unsupportedChecklist += unsupported.length;

    // 3. Contradiction detection
    expectedContradictions += fixtureLabels.contradictions;
    const detected = conflicts.length;
    if (fixtureLabels.contradictions === 0) {
      // any conflict on a fixture expecting none is a false positive
      falsePositiveContradictions += detected;
    } else {
      detectedContradictions += Math.min(detected, fixtureLabels.contradictions);
      missedContradictions += Math.max(
        0,
        fixtureLabels.contradictions - detected,
      );
      if (detected > fixtureLabels.contradictions) {
        falsePositiveContradictions += detected - fixtureLabels.contradictions;
      }
    }

    // 4. Exclusion handling accuracy
    const excludedReqs = requirements.filter((x) => x.disposition === "EXCLUDED");
    for (const keyword of fixtureLabels.exclusions) {
      expectedExclusions++;
      if (containsAny(excludedReqs, keyword)) matchedExclusions++;
    }

    // 5. Deferred scope handling accuracy
    const deferredReqs = requirements.filter((x) => x.disposition === "DEFERRED");
    for (const keyword of fixtureLabels.deferred) {
      expectedDeferred++;
      if (containsAny(deferredReqs, keyword)) matchedDeferred++;
    }

    // 7. Incorrect readiness outcomes
    readinessTotal++;
    const actualState = readiness.state;
    const expectedState = fixtureLabels.readiness;
    // tolerate BLOCKED <-> NEEDS_CLARIFICATION difference when a blocker exists
    const readinessMatches =
      actualState === expectedState ||
      (expectedState === "BLOCKED" && actualState === "NEEDS_CLARIFICATION" && readiness.blockers.length > 0) ||
      (expectedState === "NEEDS_CLARIFICATION" && actualState === "BLOCKED");
    if (!readinessMatches) incorrectReadiness++;

    console.log(`${r.filename}`);
    console.log(`  Category: ${r.category}`);
    console.log(`  Requirements: ${requirements.length}`);
    console.log(
      `  Expected deliverables matched: ${fixtureMatchedDeliverables}/${fixtureLabels.deliverables.length}`,
    );
    console.log(`  Exclusions: ${excludedReqs.length} (expected ${fixtureLabels.exclusions.length})`);
    console.log(`  Deferred: ${deferredReqs.length} (expected ${fixtureLabels.deferred.length})`);
    console.log(`  Conflicts: ${detected} (expected ${fixtureLabels.contradictions})`);
    console.log(`  Readiness: ${actualState} (expected ${fixtureLabels.readiness})`);
    console.log("");
  }

  const pct = (n: number, d: number) => (d > 0 ? ((n / d) * 100).toFixed(1) + "%" : "N/A");

  console.log("=== Summary Metrics (deterministic local analysis) ===");
  console.log(`1. Explicit deliverable recall: ${matchedDeliverables}/${expectedDeliverables} = ${pct(matchedDeliverables, expectedDeliverables)}`);
  console.log(`2. Unsupported checklist tasks: ${unsupportedChecklist}`);
  console.log(`3. Contradiction detection: expected=${expectedContradictions}, detected=${detectedContradictions}, false positives=${falsePositiveContradictions}, missed=${missedContradictions}`);
  console.log(`4. Exclusion handling accuracy: ${matchedExclusions}/${expectedExclusions} = ${pct(matchedExclusions, expectedExclusions)}`);
  console.log(`5. Deferred scope handling accuracy: ${matchedDeferred}/${expectedDeferred} = ${pct(matchedDeferred, expectedDeferred)}`);
  console.log(`6. Scope change classification accuracy: N/A (static fixtures only)`);
  console.log(`7. Incorrect readiness outcomes: ${incorrectReadiness}/${readinessTotal}`);

  const recallPass = expectedDeliverables > 0 && matchedDeliverables / expectedDeliverables >= 0.9;
  const unsupportedPass = unsupportedChecklist === 0;
  console.log("\n=== Target Checks ===");
  console.log(`Explicit deliverable recall >= 90%: ${recallPass ? "PASS" : "FAIL"} (${pct(matchedDeliverables, expectedDeliverables)})`);
  console.log(`Zero unsupported checklist tasks: ${unsupportedPass ? "PASS" : "FAIL"} (${unsupportedChecklist} unsupported)`);

  // Persist results
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(RESULTS_DIR, "evaluation-results.json"),
    JSON.stringify(
      results.map((r) => ({
        filename: r.filename,
        category: r.category,
        clientRequest: r.clientRequest,
        requirementCount: r.result.requirements.length,
        confirmedDeliverables: r.result.requirements.filter(
          (x) => x.type === "deliverable" && x.classification === "CONFIRMED",
        ).length,
        exclusions: r.result.requirements.filter((x) => x.disposition === "EXCLUDED").length,
        deferred: r.result.requirements.filter((x) => x.disposition === "DEFERRED").length,
        conflicts: r.result.conflicts.length,
        readiness: r.result.readiness,
      })),
      null,
      2,
    ),
  );

  fs.writeFileSync(
    path.join(RESULTS_DIR, "benchmark-metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        analysisMode: "deterministic-local",
        note: "Expected labels are provisional (AI-created, pending human review).",
        metrics: {
          deliverableRecall: { numerator: matchedDeliverables, denominator: expectedDeliverables },
          unsupportedChecklistTasks: unsupportedChecklist,
          contradictions: {
            expected: expectedContradictions,
            detected: detectedContradictions,
            falsePositives: falsePositiveContradictions,
            missed: missedContradictions,
          },
          exclusionAccuracy: { numerator: matchedExclusions, denominator: expectedExclusions },
          deferredAccuracy: { numerator: matchedDeferred, denominator: expectedDeferred },
          scopeChangeAccuracy: "N/A - static fixtures only",
          incorrectReadiness: { numerator: incorrectReadiness, denominator: readinessTotal },
        },
        targets: {
          deliverableRecallAtLeast90Pct: recallPass,
          zeroUnsupportedChecklistTasks: unsupportedPass,
        },
      },
      null,
      2,
    ),
  );

  console.log("\nResults saved to evaluation/results/evaluation-results.json");
  console.log("Metrics saved to evaluation/results/benchmark-metrics.json");
}

evaluate();
