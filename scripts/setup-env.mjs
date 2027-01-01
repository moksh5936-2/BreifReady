#!/usr/bin/env node
/**
 * BriefReady — interactive local environment setup.
 *
 * Run:  npm run setup:env
 *
 * - Reads existing .env.local if present and reports presence only.
 * - Prompts for missing/invalid values one at a time with masked secret input.
 * - Validates formats before accepting.
 * - Preserves existing valid values and unrelated keys/comments.
 * - Writes .env.local atomically with 0600 permissions where supported.
 * - Never prints credential values, never takes credentials as CLI arguments.
 * - Ctrl+C cancels without modifying the existing file.
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENV_LOCAL = path.join(ROOT, ".env.local");

const isTty = process.stdin.isTTY === true;

const VARS = [
  {
    key: "NEXT_PUBLIC_SUPABASE_URL",
    label: "Supabase project URL (e.g. https://xxxx.supabase.co)",
    kind: "text",
    validate: (v) => {
      try {
        const u = new URL(v);
        return u.protocol === "https:" && /\.supabase\.co$/i.test(u.hostname);
      } catch {
        return false;
      }
    },
    error: "must be an https Supabase project URL (*.supabase.co)",
  },
  {
    key: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    label: "Supabase publishable (anon) key",
    kind: "secret",
    validate: (v) => v.length >= 20 && !/\s/.test(v),
    error: "must be a non-empty key without spaces",
  },
  {
    key: "GEMINI_API_KEY",
    label: "Gemini API key (Google AI Studio free tier)",
    kind: "secret",
    validate: (v) => v.length >= 20 && !/\s/.test(v),
    error: "must be a non-empty key without spaces",
  },
  {
    key: "GEMINI_MODEL",
    label: "Gemini model",
    kind: "text",
    default: "gemini-3.1-flash-lite",
    validate: (v) => /^[a-z0-9][a-z0-9.\-]*$/i.test(v) && v.length <= 80,
    error: "must be a model identifier like gemini-3.1-flash-lite",
  },
  {
    key: "PUBLIC_AI_ENABLED",
    label: "Public AI-assisted analysis enabled",
    kind: "bool",
    default: "true",
    validate: (v) => v === "true" || v === "false",
    error: "must be true or false",
  },
];

/* ------------------------------------------------------------------ */
/* .env parsing                                                        */
/* ------------------------------------------------------------------ */

function parseEnvFile(text) {
  const map = new Map();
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
    map.set(key, value);
  }
  return map;
}

/** Escape a value so it is safe inside a double-quoted .env value. */
function escapeEnvValue(value) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r");
}

/** Format a value: quote when it contains characters that need quoting. */
function formatEnvValue(value) {
  if (value === "") return "";
  if (/[\s#"'\\]/.test(value)) {
    return `"${escapeEnvValue(value)}"`;
  }
  return value;
}

function readExisting() {
  if (!fs.existsSync(ENV_LOCAL)) return "";
  return fs.readFileSync(ENV_LOCAL, "utf8");
}

/**
 * Update the existing file content, preserving unrelated lines/comments.
 * Returns the new file content.
 */
function buildContent(existingText, values) {
  const lines = existingText ? existingText.split(/\r?\n/) : [];
  const seen = new Set();

  const out = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return line;
    const eq = line.indexOf("=");
    if (eq === -1) return line;
    const key = line.slice(0, eq).trim();
    if (!Object.prototype.hasOwnProperty.call(values, key)) return line;
    seen.add(key);
    return `${key}=${formatEnvValue(values[key])}`;
  });

  for (const [key, value] of Object.entries(values)) {
    if (!seen.has(key)) {
      out.push(`${key}=${formatEnvValue(value)}`);
    }
  }

  return out.join("\n").replace(/\n{3,}/g, "\n\n") + "\n";
}

function writeAtomic(content) {
  const tmp = `${ENV_LOCAL}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, content, { mode: 0o600 });
    fs.renameSync(tmp, ENV_LOCAL);
  } finally {
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    } catch {
      /* ignore */
    }
  }
  try {
    fs.chmodSync(ENV_LOCAL, 0o600);
  } catch {
    /* chmod not supported on this platform */
  }
}

/* ------------------------------------------------------------------ */
/* Prompting                                                           */
/* ------------------------------------------------------------------ */

function ask(question, { secret = false } = {}) {
  return new Promise((resolve) => {
    if (!isTty) {
      // Non-interactive: read one line from stdin (for scripted setup).
      const rl = readline.createInterface({ input: process.stdin });
      let answered = false;
      rl.once("line", (line) => {
        answered = true;
        rl.close();
        resolve(line.trim());
      });
      rl.once("close", () => {
        if (!answered) resolve("");
      });
      return;
    }

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });

    let muted = false;
    const originalWrite = rl._writeToOutput?.bind(rl);
    rl._writeToOutput = function (str) {
      if (muted) {
        // Show a mask glyph per typed character, never the character itself.
        const masked = str.replace(/[^\n\r]/g, "*");
        process.stdout.write(masked);
        return;
      }
      if (originalWrite) originalWrite(str);
      else process.stdout.write(str);
    };

    if (secret) {
      rl.question(question, (answer) => {
        muted = false;
        rl.close();
        process.stdout.write("\n");
        resolve(answer.trim());
      });
      muted = true;
    } else {
      rl.question(question, (answer) => {
        rl.close();
        resolve(answer.trim());
      });
    }
  });
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

async function main() {
  const existingText = readExisting();
  const existing = parseEnvFile(existingText);

  if (isTty) {
    console.log("BriefReady environment setup");
    console.log("Values are never printed. Existing valid values are preserved.\n");
  }

  const values = {};
  const unresolved = [];

  for (const spec of VARS) {
    const current = existing.get(spec.key);
    const present = typeof current === "string" && current.length > 0;
    const valid = present && spec.validate(current);

    if (valid) {
      values[spec.key] = current;
      if (isTty) console.log(`${spec.key}: existing valid value kept`);
      continue;
    }

    if (present && !valid) {
      if (isTty) console.log(`${spec.key}: existing value is invalid (${spec.error})`);
    } else if (isTty) {
      console.log(`${spec.key}: MISSING`);
    }

    // Ask one at a time until valid, or cancel on empty input.
    const hint = spec.default ? ` [default: ${spec.default}]` : "";
    let accepted = null;

    // In non-interactive mode, allow a default to satisfy the var if provided.
    if (!isTty && spec.default) {
      accepted = spec.default;
    } else {
      for (;;) {
        const answer = await ask(`${spec.key}${hint}: `, {
          secret: spec.kind === "secret",
        });
        if (answer === "") {
          if (spec.default) {
            accepted = spec.default;
            break;
          }
          // Empty => skip; variable left unresolved (kept as missing).
          break;
        }
        if (spec.validate(answer)) {
          accepted = answer;
          break;
        }
        if (isTty) console.log(`  Invalid: ${spec.error}. Try again.`);
        else break;
      }
    }

    if (accepted !== null) {
      values[spec.key] = accepted;
    } else {
      unresolved.push(spec.key);
    }
  }

  // Cancel path: nothing written until this point.
  if (unresolved.length > 0 && isTty) {
    console.log("\nUnresolved variables (left unchanged):", unresolved.join(", "));
  }

  // Only write if something actually changed or the file is new.
  const newContent = buildContent(existingText, values);
  if (newContent === existingText && fs.existsSync(ENV_LOCAL)) {
    if (isTty) console.log("\n.env.local already up to date.");
    return;
  }

  writeAtomic(newContent);

  // Report presence only — never values.
  if (isTty) {
    console.log("\nWrote .env.local (mode 0600 where supported).");
    for (const spec of VARS) {
      console.log(
        `  ${spec.key}: ${values[spec.key] ? "CONFIGURED" : "MISSING"}`,
      );
    }
    console.log("\nNext: npm run check:env");
  }
}

let cancelled = false;
process.on("SIGINT", () => {
  cancelled = true;
  console.log("\nCancelled — .env.local not modified.");
  process.exit(130);
});

main().catch((err) => {
  if (cancelled) process.exit(130);
  console.error("Setup failed:", err?.message ?? err);
  process.exit(1);
});
