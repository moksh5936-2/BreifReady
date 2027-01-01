#!/usr/bin/env node
/**
 * BriefReady — environment validation.
 *
 * Run:  npm run check:env
 *
 * Reports presence/format only. Never prints values, prefixes or suffixes.
 * Configuration presence is not proof of a live integration.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function parseEnvText(text) {
  const out = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

function loadEnv() {
  const merged = {};
  for (const file of [".env", ".env.local"]) {
    const p = path.join(ROOT, file);
    if (fs.existsSync(p)) {
      Object.assign(merged, parseEnvText(fs.readFileSync(p, "utf8")));
    }
  }
  // Real environment wins over files (matches Next.js behaviour).
  for (const key of [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "GEMINI_API_KEY",
    "GEMINI_MODEL",
    "PUBLIC_AI_ENABLED",
  ]) {
    if (process.env[key] !== undefined) merged[key] = process.env[key];
  }
  return merged;
}

const env = loadEnv();

const supabaseUrlSchema = z
  .string()
  .url()
  .regex(/^https:\/\/[a-z0-9.-]+\.supabase\.co\/?$/i, "must be a Supabase project URL");

const keySchema = z.string().min(20).regex(/^\S+$/, "must not contain spaces");
const modelSchema = z.string().regex(/^[a-z0-9][a-z0-9.\-]*$/i, "invalid model id").max(80);
const boolSchema = z.enum(["true", "false"]);

const has = (k) => typeof env[k] === "string" && env[k].length > 0;

function configStatus(key, schema) {
  if (!has(key)) return "MISSING";
  const ok = schema.safeParse(env[key]).success;
  return ok ? "CONFIGURED" : "INVALID";
}

const supabaseUrlStatus = configStatus("NEXT_PUBLIC_SUPABASE_URL", supabaseUrlSchema);
const supabaseKeyStatus = configStatus("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", keySchema);
const geminiKeyStatus = configStatus("GEMINI_API_KEY", keySchema);

let geminiModelStatus;
if (!has("GEMINI_MODEL")) geminiModelStatus = "INVALID";
else geminiModelStatus = modelSchema.safeParse(env.GEMINI_MODEL).success ? "VALID" : "INVALID";

const aiFlag = has("PUBLIC_AI_ENABLED") ? env.PUBLIC_AI_ENABLED : "true";
const aiStatus =
  boolSchema.safeParse(aiFlag).success && aiFlag === "true" ? "ENABLED" : "DISABLED";

console.log("BriefReady environment check");
console.log(`NEXT_PUBLIC_SUPABASE_URL: ${supabaseUrlStatus}`);
console.log(`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: ${supabaseKeyStatus}`);
console.log(`GEMINI_API_KEY: ${geminiKeyStatus}`);
console.log(`GEMINI_MODEL: ${geminiModelStatus}`);
console.log(`PUBLIC_AI_ENABLED: ${aiStatus}`);
console.log("");
console.log("Note: configuration presence is not live-integration proof.");
console.log(
  supabaseUrlStatus === "CONFIGURED" && supabaseKeyStatus === "CONFIGURED"
    ? "Supabase: configured (live verification required)."
    : "Supabase: not fully configured — guest mode remains available.",
);
console.log(
  geminiKeyStatus === "CONFIGURED" && aiStatus === "ENABLED"
    ? "Gemini: configured (live verification required)."
    : "Gemini: not configured/disabled — local analysis remains the default.",
);
