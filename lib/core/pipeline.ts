import type { Category, Point, ProjectType, Review } from "./types";
import { uid } from "./types";
import { locateQuote, overlapRatio } from "./quote";
import { runRules } from "./rules";
import { missingPoints } from "./checklists";
import { detectLanguage, wordCount } from "./hinglish";

/** A point as proposed by the AI, before the safety gate. */
export interface AiPoint {
  label: "confirmed" | "unclear";
  category: Category;
  title: string;
  quote: string;
  note?: string;
  question?: string;
}

export interface AiResult {
  projectTitle?: string;
  points: AiPoint[];
  model?: string;
}

export const DEFAULT_WEIGHT: Record<Category, number> = {
  timeline: 10,
  platform: 9.5,
  deliverable: 9,
  feature: 8.5,
  budget: 8,
  content: 7.5,
  project: 7,
  role: 6,
  style: 6,
  other: 5,
};

const DEFAULT_QUESTION: Record<Category, string> = {
  timeline: "What exact date should it be ready by?",
  platform: "Which platforms or technologies must it use?",
  deliverable: "What exactly should be delivered at the end?",
  feature: "Can you describe exactly how this feature should work?",
  budget: "What budget range do you have in mind (amount and currency)?",
  content: "Who will provide the text, images and other content?",
  project: "Can you describe the project in one or two sentences?",
  role: "Who is responsible for this part of the work?",
  style: "Can you share 2–3 examples of designs you like?",
  other: "Could you clarify what you mean here?",
};

/** Step 04, the safety gate: a quote that is not in the request can never be Confirmed. */
export function validateAiPoint(p: AiPoint, request: string): Point {
  const match = locateQuote(request, p.quote);
  const base: Point = {
    id: uid(),
    label: p.label,
    category: p.category,
    title: p.title.trim(),
    quote: p.quote.trim(),
    note: p.note?.trim() || undefined,
    question: p.question?.trim() || undefined,
    weight: DEFAULT_WEIGHT[p.category],
    source: "ai",
    quoteStatus: match.status,
    span: match.span,
  };
  if (match.span) base.quote = request.slice(match.span[0], match.span[1]);
  if (match.status === "not_found") {
    base.label = "unclear";
    base.needsReview = true;
    base.note = "AI quote not found in the request: check before using";
    base.question = base.question || DEFAULT_QUESTION[p.category];
  } else if (base.label === "unclear" && !base.question) {
    base.question = DEFAULT_QUESTION[p.category];
  }
  return base;
}

/** Combine AI points with rule points; rule points enrich overlapping AI points. */
export function mergePoints(aiPoints: Point[], rulePoints: Point[]): Point[] {
  const merged = [...aiPoints];
  for (const r of rulePoints) {
    const twin = merged.find(
      (m) => m.span && r.span && m.label === r.label && (m.source !== "rules" || m.category === r.category) && overlapRatio(m.span, r.span) >= 0.5
    );
    if (twin) {
      if (r.label === "unclear") {
        twin.question = twin.question || r.question;
        twin.weight = Math.max(twin.weight ?? 0, r.weight ?? 0);
        twin.note = twin.note || r.note;
      }
      continue;
    }
    merged.push(r);
  }
  return merged.sort((a, b) => (a.span?.[0] ?? 1e9) - (b.span?.[0] ?? 1e9));
}

export function buildReview(
  request: string,
  projectType: ProjectType,
  ai?: AiResult,
  aiError?: string,
  now = new Date()
): Review {
  const rulePoints = runRules(request, projectType, now);
  const aiPoints = (ai?.points ?? []).map((p) => validateAiPoint(p, request));
  const points = mergePoints(aiPoints, rulePoints);
  const missing = missingPoints(request, projectType, points);
  const notes: string[] = [];
  if (detectLanguage(request) === "hinglish") {
    notes.push("This message mixes Hindi and English. It was read as written, and every quote stays in the client's own words.");
  }
  if (wordCount(request) <= 8) {
    notes.push("This message is very short, so most decisions are still open. The questions below are the ones to ask first.");
  }
  return {
    request,
    projectType,
    notes: notes.length ? notes : undefined,
    points: [...points, ...missing],
    projectTitle: ai?.projectTitle?.trim() || undefined,
    aiUsed: !!ai,
    aiModel: ai?.model,
    aiError,
  };
}

export function countLabels(points: Point[]) {
  return {
    confirmed: points.filter((p) => p.label === "confirmed").length,
    unclear: points.filter((p) => p.label === "unclear").length,
    missing: points.filter((p) => p.label === "missing").length,
  };
}
