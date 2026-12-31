import { NextResponse } from "next/server";
import { z } from "zod";
import { extractRequirements, getGeminiStatus } from "@/lib/ai/gemini";

const MAX_INPUT_LENGTH = 12000;
const MAX_CANDIDATES = 50;
const REQUEST_TIMEOUT_MS = 15000;
const RATE_LIMIT_WINDOW_MS = 60000;
const RATE_LIMIT_MAX = 20;

const AnalyzeSchema = z.object({
  clientRequest: z.string().min(1).max(MAX_INPUT_LENGTH),
  mode: z.enum(["local", "ai-assisted"]).default("local"),
});

/* ------------------------------------------------------------------ */
/* In-memory abuse controls (per-serverless-instance, not global)     */
/* ------------------------------------------------------------------ */

const rateHits = new Map<string, number[]>();
const recentSubmissions = new Map<string, number>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const hits = (rateHits.get(ip) ?? []).filter((t) => t > windowStart);
  if (hits.length >= RATE_LIMIT_MAX) return true;
  hits.push(now);
  rateHits.set(ip, hits);
  return false;
}

function duplicateSubmission(bodyHash: string): boolean {
  const now = Date.now();
  const last = recentSubmissions.get(bodyHash);
  if (last && now - last < RATE_LIMIT_WINDOW_MS) return true;
  recentSubmissions.set(bodyHash, now);
  return false;
}

function hashBody(text: string): string {
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = ((h << 5) - h + text.charCodeAt(i)) | 0;
  }
  return String(h);
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error("timeout")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timeoutId));
}

export async function POST(req: Request): Promise<NextResponse> {
  const status = getGeminiStatus();
  if (!status.configured) {
    return NextResponse.json(
      { error: "AI extraction is not configured. Local analysis remains available." },
      { status: 503 },
    );
  }

  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429 },
    );
  }

  let body: { clientRequest?: string; mode?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = AnalyzeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request: clientRequest is required" },
      { status: 400 },
    );
  }

  const { clientRequest, mode } = parsed.data;
  if (mode !== "ai-assisted") {
    return NextResponse.json({ candidates: [], mode: "local" });
  }

  const bodyHash = hashBody(clientRequest);
  if (duplicateSubmission(bodyHash)) {
    return NextResponse.json(
      { error: "Duplicate submission detected" },
      { status: 409 },
    );
  }

  let result: Awaited<ReturnType<typeof extractRequirements>>;
  try {
    result = await withTimeout(extractRequirements(clientRequest), REQUEST_TIMEOUT_MS);
  } catch {
    return NextResponse.json(
      { error: "AI extraction timed out. Local analysis remains available." },
      { status: 504 },
    );
  }

  if ("error" in result) {
    return NextResponse.json(
      { error: "AI extraction is temporarily unavailable. Local analysis remains available." },
      { status: 502 },
    );
  }

  const candidates = result.requirements.slice(0, MAX_CANDIDATES).map((c) => ({
    title: c.title,
    description: c.description,
    category: c.category,
    sourceQuote: c.sourceQuote,
    modality: c.modality,
    responsibleParty: c.responsibleParty,
    semanticKey: c.semanticKey,
  }));

  return NextResponse.json({ candidates, mode: "ai-assisted", projectCategory: result.projectCategory });
}
