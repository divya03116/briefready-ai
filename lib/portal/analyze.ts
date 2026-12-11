import { buildReview } from "@/lib/core/pipeline";
import { maskContacts } from "@/lib/core/mask";
import type { ProjectType, Review } from "@/lib/core/types";

export interface AnalyzeResult { review?: Review; error?: string; masked?: number }

/** Runs the real analysis on the server (rules + Gemini + quote check). Falls back to the rule engine only if the server is unreachable. */
export async function analyzeRequest(request: string, projectType: ProjectType, mask: boolean, signal?: AbortSignal): Promise<AnalyzeResult> {
  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request, projectType, mask }),
      signal,
    });
    const data = await res.json().catch(() => null);
    if (res.status === 400 || res.status === 429 || res.status === 413) return { error: data?.error ?? "Please check the request and try again." };
    if (!res.ok || !data?.review) throw new Error("server");
    return { review: data.review as Review, masked: data.masked };
  } catch (err) {
    if ((err as Error).name === "AbortError") return {};
    const text = mask ? maskContacts(request).text : request;
    return { review: buildReview(text.trim(), projectType, undefined, "The analysis service could not be reached, so the rule-based scan was run in your browser.") };
  }
}
