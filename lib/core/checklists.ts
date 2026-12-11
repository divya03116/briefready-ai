import type { Category, Point, ProjectType } from "./types";
import { uid } from "./types";

/**
 * Missing-decision checklists (F6). Missing items come ONLY from this fixed
 * list, never from the AI, so every Missing point is explainable.
 * An item is covered when a point of one of its categories exists, or the
 * request mentions one of its cover words.
 */
export interface ChecklistEntry {
  key: string;
  title: string;
  question: string;
  weight: number;
  categories: Category[];
  cover?: RegExp;
}

const deadline: ChecklistEntry = {
  key: "deadline",
  title: "Deadline",
  question: "By what date must it be ready or live?",
  weight: 10,
  categories: ["timeline"],
  cover: /\b(deadline|due date|launch date)\b/i,
};
const budget: ChecklistEntry = {
  key: "budget",
  title: "Budget",
  question: "What budget have you set for this project (amount and currency)?",
  weight: 8,
  categories: ["budget"],
};
const revisions: ChecklistEntry = {
  key: "revisions",
  title: "Revisions and sign-off",
  question: "How many rounds of changes are included, and who gives final approval?",
  weight: 6.5,
  categories: [],
  cover: /\b(revisions?|changes|approv\w*|sign[- ]?off|feedback rounds?)\b/i,
};
const maintenance: ChecklistEntry = {
  key: "maintenance",
  title: "Support after launch",
  question: "Will you need updates or maintenance after launch?",
  weight: 4,
  categories: [],
  cover: /\b(maintenance|maintain|support|after launch)\b/i,
};

export const CHECKLISTS: Record<ProjectType, ChecklistEntry[]> = {
  website: [
    deadline,
    {
      key: "pages",
      title: "Pages and sections",
      question: "Which pages do you need (for example Home, About, Services, Contact)?",
      weight: 9,
      categories: [],
      cover: /\b(pages?|sections?|home ?page|landing page|one[- ]pager)\b/i,
    },
    {
      key: "features",
      title: "Core features",
      question: "What must visitors be able to do on the site (order, book, contact, buy)?",
      weight: 8.5,
      categories: ["feature"],
    },
    budget,
    {
      key: "content",
      title: "Text and images owner",
      question: "Who will write the text and provide the photos?",
      weight: 7.5,
      categories: ["content"],
      cover: /\b(content|copy|text|photos?|images?|pictures?)\b/i,
    },
    revisions,
    {
      key: "style",
      title: "Visual style and references",
      question: "Can you share 2–3 websites whose look you like?",
      weight: 6,
      categories: ["style"],
      cover: /\b(design|style|look|colou?rs?|theme|brand(?:ing)?|reference|logo)\b/i,
    },
    {
      key: "hosting",
      title: "Domain and hosting",
      question: "Do you already have a domain and hosting, or should I arrange them?",
      weight: 5,
      categories: [],
      cover: /\b(hosting|domain|server|\.com|\.in)\b/i,
    },
    maintenance,
  ],
  mobile_app: [
    deadline,
    {
      key: "platforms",
      title: "Android, iOS or both",
      question: "Should the app run on Android, iOS, or both?",
      weight: 9.5,
      categories: ["platform"],
      cover: /\b(android|ios|iphone|play ?store|app ?store|cross[- ]platform)\b/i,
    },
    {
      key: "features",
      title: "Core features and screens",
      question: "What are the main things a user must be able to do in the app?",
      weight: 8.5,
      categories: ["feature"],
    },
    budget,
    {
      key: "accounts",
      title: "User accounts and login",
      question: "Do users need to sign up or log in? If so, how (phone OTP, email, Google)?",
      weight: 7,
      categories: [],
      cover: /\b(log ?in|sign ?up|accounts?|register|registration|otp)\b/i,
    },
    {
      key: "backend",
      title: "Admin panel and data",
      question: "Who manages the app's data, and do you need an admin panel?",
      weight: 7,
      categories: [],
      cover: /\b(admin|backend|back-end|dashboard|cms|server|database|api)\b/i,
    },
    {
      key: "content",
      title: "Content and assets owner",
      question: "Who provides the text, images and logo for the app?",
      weight: 6,
      categories: ["content"],
      cover: /\b(content|text|photos?|images?|logo|assets)\b/i,
    },
    {
      key: "style",
      title: "Design style and references",
      question: "Are there 2–3 apps whose look and feel you like?",
      weight: 5.5,
      categories: ["style"],
      cover: /\b(design|style|ui|look|colou?rs?|theme|brand(?:ing)?)\b/i,
    },
    revisions,
    {
      key: "publishing",
      title: "Store publishing",
      question: "Should I publish the app to the stores, and under whose developer account?",
      weight: 5,
      categories: [],
      cover: /\b(publish\w*|play ?store|app ?store|launch)\b/i,
    },
    maintenance,
  ],
  general: [
    deadline,
    {
      key: "deliverables",
      title: "Exact deliverables",
      question: "What exactly should be delivered at the end (files, formats, quantity)?",
      weight: 9.5,
      categories: ["deliverable", "feature", "project"],
    },
    budget,
    {
      key: "goal",
      title: "Goal and audience",
      question: "Who is this for, and what should it achieve?",
      weight: 7,
      categories: [],
      cover: /\b(audience|customers?|users?|goal|purpose|so that|target)\b/i,
    },
    {
      key: "inputs",
      title: "Inputs from the client",
      question: "What material will you provide (text, images, data, logins)?",
      weight: 7,
      categories: ["content"],
      cover: /\b(content|text|photos?|images?|data|files?|material)\b/i,
    },
    {
      key: "style",
      title: "Style and quality references",
      question: "Can you share an example of the result you have in mind?",
      weight: 6,
      categories: ["style"],
      cover: /\b(style|reference|example|sample|look|design)\b/i,
    },
    revisions,
    {
      key: "contact",
      title: "Point of contact",
      question: "Who will give feedback and approve the work on your side?",
      weight: 4,
      categories: ["role"],
      cover: /\b(contact person|point of contact|coordinate|report to|manager)\b/i,
    },
  ],
};

export function missingPoints(request: string, type: ProjectType, points: Point[]): Point[] {
  const present = new Set(points.filter((p) => p.label !== "missing").map((p) => p.category));
  return CHECKLISTS[type]
    .filter((item) => {
      if (item.categories.some((c) => present.has(c))) return false;
      if (item.cover && item.cover.test(request)) return false;
      return true;
    })
    .map((item) => ({
      id: uid(),
      label: "missing" as const,
      category: item.categories[0] ?? "other",
      title: item.title,
      note: "not mentioned",
      question: item.question,
      weight: item.weight,
      source: "checklist" as const,
      quoteStatus: "none" as const,
    }));
}
