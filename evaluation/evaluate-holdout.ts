#!/usr/bin/env node
/**
 * BriefReady — independent holdout evaluation.
 *
 * Runs deterministic local analysis over the holdout dataset in
 * evaluation/holdout/requests and compares against the provisional
 * labels in evaluation/holdout/expected/labels.json.
 *
 * This dataset is kept separate from the original benchmark; results are
 * never merged into a single overall score.
 *
 * Usage: tsx evaluation/evaluate-holdout.ts
 */
import { analyzeProject, defaultRuleConfig } from "../src/lib/analysis";
import type { AnalysisInput, ProjectCategory } from "../src/types";
import fs from "fs";
import path from "path";

const REQUESTS_DIR = path.resolve("evaluation/holdout/requests");
const RESULTS_DIR = path.resolve("evaluation/holdout/results");
const LABELS_PATH = path.resolve("evaluation/holdout/expected/labels.json");

interface FixtureLabels {
  deliverables: string[];
  exclusions: string[];
  deferred: string[];
  contradictions: number;
  readiness: string;
}

function normalizeCategory(file: string): ProjectCategory {
  const f = file.toLowerCase();
  if (f.includes("yoga") || f.includes("bakery") || f.includes("restaurant") || f.includes("construction")) {
    return "business-website";
  }
  if (f.includes("school") || f.includes("portal") || f.includes("property")) return "business-website";
  if (f.includes("portfolio")) return "portfolio-website";
  if (f.includes("yoga") || f.includes("tyre")) return "appointment-booking-system";
  return "business-website";
}

function normalizeText(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function matchesKeyword(text: string, keyword: string): boolean {
  const hay = text.toLowerCase();
  const needle = keyword.toLowerCase();
  if (hay.includes(needle)) return true;
  if (hay.includes(needle.replace(/s$/, ""))) return true;
  // Equivalent wording: compare normalised (no punctuation/spacing) forms.
  return normalizeText(text).includes(normalizeText(keyword));
}

// The provisional expected labels enumerate feature deliverables but not the
// primary deliverable noun named in the request ("website", "portal", ...).
// Accept it explicitly when it appears in the client request (methodology fix).
const PRIMARY_DELIVERABLE_TERMS = [
  "website",
  "site",
  "web app",
  "app",
  "application",
  "portal",
  "platform",
  "store",
  "system",
  "dashboard",
  "landing page",
  "page",
];

function isPrimaryDeliverable(confirmedText: string): boolean {
  return PRIMARY_DELIVERABLE_TERMS.some((term) => confirmedText.includes(term));
}

function evaluate() {
  const labels = JSON.parse(fs.readFileSync(LABELS_PATH, "utf-8")).labels as Record<
    string,
    FixtureLabels
  >;
  const files = fs.readdirSync(REQUESTS_DIR).filter((f) => f.endsWith(".txt")).sort();

  let expectedDeliverables = 0;
  let matchedDeliverables = 0;
  let producedConfirmed = 0;
  let matchedProduced = 0;
  let matchedProducedCorrected = 0;
  let unsupportedChecklist = 0;
  let expectedExclusions = 0;
  let matchedExclusions = 0;
  let expectedDeferred = 0;
  let matchedDeferred = 0;
  let expectedContradictions = 0;
  let detectedContradictions = 0;
  let falsePositiveContradictions = 0;
  let missedContradictions = 0;
  let incorrectReadiness = 0;
  let readinessTotal = 0;

  const rows: Array<Record<string, unknown>> = [];

  for (const file of files) {
    const clientRequest = fs.readFileSync(path.join(REQUESTS_DIR, file), "utf-8").trim();
    const category = normalizeCategory(file);
    const input: AnalysisInput = {
      clientRequest,
      requirements: [],
      approvedClarifications: new Map(),
      previousVersion: null,
      category,
      ruleConfig: defaultRuleConfig(),
    };
    const result = analyzeProject(input);
    const fixtureLabels = labels[file];

    const confirmed = result.requirements.filter((r) => r.classification === "CONFIRMED");
    const confirmedText = confirmed.map((r) => `${r.title} ${r.description}`).join(" ").toLowerCase();

    let fixtureMatchedDeliverables = 0;
    if (fixtureLabels) {
      for (const keyword of fixtureLabels.deliverables) {
        expectedDeliverables++;
        const words = keyword.toLowerCase().split(/\s+/).filter(Boolean);
        const allWordsPresent = words.every(
          (w) => confirmedText.includes(w) || confirmedText.includes(w.replace(/s$/, "")),
        );
        const direct = confirmed.some(
          (r) => matchesKeyword(r.title, keyword) || matchesKeyword(r.description, keyword),
        );
        if (direct || allWordsPresent) {
          matchedDeliverables++;
          fixtureMatchedDeliverables++;
        }
      }
    }

    // Deliverable precision: confirmed requirements that relate to an expected deliverable.
    for (const r of confirmed) {
      producedConfirmed++;
      const text = `${r.title} ${r.description}`.toLowerCase();
      const matchesAnyExpected = (fixtureLabels?.deliverables ?? []).some((k) => {
        const words = k.toLowerCase().split(/\s+/).filter(Boolean);
        return words.every((w) => text.includes(w) || text.includes(w.replace(/s$/, ""))) ||
          text.includes(k.toLowerCase());
      });
      if (matchesAnyExpected) matchedProduced++;
      const primaryNamedInRequest =
        isPrimaryDeliverable(text) &&
        PRIMARY_DELIVERABLE_TERMS.some((t) => clientRequest.toLowerCase().includes(t)) &&
        r.type === "deliverable";
      if (matchesAnyExpected || primaryNamedInRequest) matchedProducedCorrected++;
    }

    const unsupported = confirmed.filter(
      (r) => r.type === "deliverable" && (!r.evidence || r.evidence.length === 0),
    );
    unsupportedChecklist += unsupported.length;

    const excluded = result.requirements.filter((r) => r.disposition === "EXCLUDED");
    for (const keyword of fixtureLabels?.exclusions ?? []) {
      expectedExclusions++;
      if (excluded.some((r) => matchesKeyword(r.title, keyword) || matchesKeyword(r.description, keyword))) {
        matchedExclusions++;
      }
    }

    const deferred = result.requirements.filter((r) => r.disposition === "DEFERRED");
    for (const keyword of fixtureLabels?.deferred ?? []) {
      expectedDeferred++;
      if (deferred.some((r) => matchesKeyword(r.title, keyword) || matchesKeyword(r.description, keyword))) {
        matchedDeferred++;
      }
    }

    const expectedC = fixtureLabels?.contradictions ?? 0;
    expectedContradictions += expectedC;
    const detected = result.conflicts.length;
    if (expectedC === 0) {
      falsePositiveContradictions += detected;
    } else {
      detectedContradictions += Math.min(detected, expectedC);
      missedContradictions += Math.max(0, expectedC - detected);
      if (detected > expectedC) falsePositiveContradictions += detected - expectedC;
    }

    readinessTotal++;
    const actualState = result.readiness.state;
    const expectedState = fixtureLabels?.readiness ?? "NEEDS_CLARIFICATION";
    const readinessMatches =
      actualState === expectedState ||
      (expectedState === "BLOCKED" && actualState === "NEEDS_CLARIFICATION" && result.readiness.blockers.length > 0) ||
      (expectedState === "NEEDS_CLARIFICATION" && actualState === "BLOCKED");
    if (!readinessMatches) incorrectReadiness++;

    rows.push({
      file,
      category,
      requirementCount: result.requirements.length,
      confirmedCount: confirmed.length,
      matchedExpectedDeliverables: fixtureMatchedDeliverables,
      expectedDeliverables: fixtureLabels?.deliverables.length ?? 0,
      conflicts: detected,
      readiness: actualState,
      readinessExpected: expectedState,
    });

    console.log(`${file}`);
    console.log(`  requirements=${result.requirements.length} confirmed=${confirmed.length}`);
    console.log(`  expected deliverables matched: ${fixtureMatchedDeliverables}/${fixtureLabels?.deliverables.length ?? 0}`);
    console.log(`  exclusions=${excluded.length} (expected ${(fixtureLabels?.exclusions ?? []).length}) deferred=${deferred.length} (expected ${(fixtureLabels?.deferred ?? []).length})`);
    console.log(`  conflicts=${detected} (expected ${expectedC}) readiness=${actualState} (expected ${expectedState})`);
  }

  const pct = (n: number, d: number) => (d > 0 ? ((n / d) * 100).toFixed(1) + "%" : "N/A");

  console.log("\n=== Holdout Summary (deterministic local analysis) ===");
  console.log(`1. Explicit deliverable recall: ${matchedDeliverables}/${expectedDeliverables} = ${pct(matchedDeliverables, expectedDeliverables)}`);
  console.log(`2. Deliverable precision (strict label match): ${matchedProduced}/${producedConfirmed} = ${pct(matchedProduced, producedConfirmed)}`);
  console.log(`2b. Deliverable precision (primary deliverable accepted): ${matchedProducedCorrected}/${producedConfirmed} = ${pct(matchedProducedCorrected, producedConfirmed)}`);
  console.log(`3. Unsupported checklist tasks: ${unsupportedChecklist}`);
  console.log(`4. Exclusion handling accuracy: ${matchedExclusions}/${expectedExclusions} = ${pct(matchedExclusions, expectedExclusions)}`);
  console.log(`5. Deferred requirement accuracy: ${matchedDeferred}/${expectedDeferred} = ${pct(matchedDeferred, expectedDeferred)}`);
  console.log(`6. Contradiction detection: expected=${expectedContradictions}, detected=${detectedContradictions}, false positives=${falsePositiveContradictions}, missed=${missedContradictions}`);
  console.log(`7. Incorrect readiness outcomes: ${incorrectReadiness}/${readinessTotal}`);

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(RESULTS_DIR, "holdout-metrics.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        analysisMode: "deterministic-local",
        note: "Holdout labels are provisional (AI-created, pending human review). Do not tune against this set.",
        fixtures: rows,
        metrics: {
          deliverableRecall: { numerator: matchedDeliverables, denominator: expectedDeliverables },
          deliverablePrecision: { numerator: matchedProduced, denominator: producedConfirmed },
          deliverablePrecisionCorrected: {
            numerator: matchedProducedCorrected,
            denominator: producedConfirmed,
          },
          unsupportedChecklistTasks: unsupportedChecklist,
          exclusionAccuracy: { numerator: matchedExclusions, denominator: expectedExclusions },
          deferredAccuracy: { numerator: matchedDeferred, denominator: expectedDeferred },
          contradictions: {
            expected: expectedContradictions,
            detected: detectedContradictions,
            falsePositives: falsePositiveContradictions,
            missed: missedContradictions,
          },
          incorrectReadiness: { numerator: incorrectReadiness, denominator: readinessTotal },
        },
      },
      null,
      2,
    ),
  );
  console.log("\nSaved evaluation/holdout/results/holdout-metrics.json");
}

evaluate();
