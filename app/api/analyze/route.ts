/**
 * POST /api/analyze: the five-step pipeline, run on the server.
 * 1 Rule engine · 2 LLM adapter (Gemini) · 3 Zod schema · 4 Quote validator · 5 Missing checklist
 * The Gemini key stays on the server. Nothing is stored.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { buildReview, type AiResult } from "@/lib/core/pipeline";
import { maskContacts } from "@/lib/core/mask";
import { extractWithGemini, MAX_INPUT_CHARS } from "@/lib/gemini";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const BodySchema = z.object({
  request: z.string().trim().min(1, "Please enter a client request first.").max(MAX_INPUT_CHARS, `The request must be under ${MAX_INPUT_CHARS} characters.`),
  projectType: z.enum(["website", "mobile_app", "general"]),
  mask: z.boolean().optional().default(false),
});

// Best-effort per-instance rate limit: 20 analyses per IP per 10 minutes.
const WINDOW_MS = 10 * 60 * 1000;
const LIMIT = 20;
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > LIMIT;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("AI took too long")), ms)),
  ]);
}

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (limited(ip)) {
    return NextResponse.json({ error: "Too many requests. Please wait a few minutes and try again." }, { status: 429 });
  }

  let body: z.infer<typeof BodySchema>;
  try {
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
    }
    body = parsed.data;
  } catch {
    return NextResponse.json({ error: "The request body must be valid JSON." }, { status: 400 });
  }

  const { text: request, masked } = body.mask ? maskContacts(body.request) : { text: body.request, masked: 0 };

  let ai: AiResult | undefined;
  let aiError: string | undefined;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    aiError = "AI analysis is not configured on this server, so the rule-based scan was used.";
  } else {
    try {
      ai = await withTimeout(extractWithGemini(apiKey, request, body.projectType, process.env.GEMINI_MODEL), 25000);
    } catch (err) {
      console.error("[analyze] Gemini failed:", err);
      aiError = "AI analysis was unavailable, so the rule-based scan was used. Please try again later.";
    }
  }

  const review = buildReview(request, body.projectType, ai, aiError);
  return NextResponse.json({ review, masked });
}

export function GET() {
  return NextResponse.json({ ok: true, ai: !!process.env.GEMINI_API_KEY });
}
