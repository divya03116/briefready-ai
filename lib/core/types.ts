export type Label = "confirmed" | "unclear" | "missing";

export type Category =
  | "project"
  | "deliverable"
  | "feature"
  | "content"
  | "timeline"
  | "budget"
  | "style"
  | "platform"
  | "role"
  | "other";

export type ProjectType = "website" | "mobile_app" | "general";

export type Source = "rules" | "ai" | "checklist" | "user";

/** Result of the safety gate: was the quote really found in the request? */
export type QuoteStatus = "found" | "fuzzy" | "not_found" | "none";

export interface Point {
  id: string;
  label: Label;
  category: Category;
  title: string;
  /** Exact phrase from the request (Confirmed and Unclear points). */
  quote?: string;
  /** Character range of the quote inside the request. */
  span?: [number, number];
  /** Why the point is unclear or missing. */
  note?: string;
  /** Question to ask the client (Unclear and Missing points). */
  question?: string;
  /** How much this point blocks the work, 1-10. Used to rank questions. */
  weight?: number;
  source: Source;
  quoteStatus: QuoteStatus;
  /** Set when the AI's quote could not be found: never Confirmed until a human decides. */
  needsReview?: boolean;
}

export interface Review {
  request: string;
  projectType: ProjectType;
  points: Point[];
  projectTitle?: string;
  aiUsed: boolean;
  aiModel?: string;
  aiError?: string;
  /** Plain-language notes about the input, such as "mixed Hindi and English" or "very short message". */
  notes?: string[];
}

export interface BriefField {
  key: string;
  label: string;
  value: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Question {
  id: string;
  text: string;
  weight: number;
}

export interface Brief {
  title: string;
  fields: BriefField[];
  deliverables: ChecklistItem[];
  openPoints: string[];
  questions: Question[];
}

export const TBC = "To be confirmed";

export const PROJECT_TYPE_LABEL: Record<ProjectType, string> = {
  website: "Website",
  mobile_app: "Mobile app",
  general: "General",
};

export const CATEGORY_LABEL: Record<Category, string> = {
  project: "Project",
  deliverable: "Deliverable",
  feature: "Feature",
  content: "Content",
  timeline: "Timeline",
  budget: "Budget",
  style: "Style",
  platform: "Platform",
  role: "Roles",
  other: "Other",
};

export const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];

let counter = 0;
export function uid(prefix = "p"): string {
  counter += 1;
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
