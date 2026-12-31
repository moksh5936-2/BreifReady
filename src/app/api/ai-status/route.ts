import { NextResponse } from "next/server";
import { getGeminiStatus } from "@/lib/ai/gemini";

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({ configured: getGeminiStatus().configured });
}
