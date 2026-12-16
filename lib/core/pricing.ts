import type { Point, ProjectType } from "./types";
import { uid } from "./types";
import { DEFAULT_RATE, HOURS_PER_DAY, baselineHours, estimateHours, priceFor, roundTo } from "./estimate";

/**
 * Quote and agreement.
 * An approved brief becomes a fixed-price quote: lines with hours, a total,
 * milestones that add up to the total, and plain terms. Everything is editable
 * by the freelancer before it is sent. The numbers are always derived from
 * the lines, never typed in separately, so they cannot disagree.
 */

export interface QuoteLine {
  id: string;
  text: string;
  hours: number;
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  percent: number;
  amount: number;
  /** Calendar date (YYYY-MM-DD). */
  due: string;
}

export type QuoteStatus = "draft" | "sent" | "accepted" | "declined";

export interface QuoteDoc {
  revision: number;
  status: QuoteStatus;
  /** Approved brief version this quote is based on. */
  baseVersion: number;
  currency: "INR";
  rate: number;
  lines: QuoteLine[];
  hours: number;
  total: number;
  milestones: Milestone[];
  /** Calendar date (YYYY-MM-DD) the quote is open until. */
  validUntil: string;
  terms: string[];
  /** Things in the brief that are not priced because they are still open. */
  exclusions: string[];
  createdAt: number;
  updatedAt: number;
  sentAt?: number;
  decidedAt?: number;
  decidedBy?: string;
  /** Name typed by the client when accepting. */
  signedName?: string;
  declineNote?: string;
}

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const DAY = 86_400_000;

const MILESTONE_NAMES: Record<ProjectType, [string, string, string]> = {
  website: ["Kick-off and design", "Build and content", "Review and launch"],
  mobile_app: ["Kick-off and design", "Build", "Testing and release"],
  general: ["Start", "Midpoint review", "Final delivery"],
};

const SKIP_FOR_PRICE = new Set(["timeline", "budget", "content"]);

export function buildLines(points: Point[], projectType: ProjectType, extraDeliverables: string[] = []): QuoteLine[] {
  const lines: QuoteLine[] = [];
  const seen = new Set<string>();
  const base = baselineHours(projectType);
  if (base > 0) {
    lines.push({
      id: uid("ql"),
      text: projectType === "website" ? "Setup, responsive layout and launch" : projectType === "mobile_app" ? "App setup, navigation and release" : "Project setup and file handover",
      hours: base,
    });
  }
  for (const p of points) {
    if (p.label !== "confirmed" || SKIP_FOR_PRICE.has(p.category)) continue;
    const hours = estimateHours(p);
    const key = p.title.toLowerCase();
    if (hours <= 0 || seen.has(key)) continue;
    seen.add(key);
    lines.push({ id: uid("ql"), text: p.title, hours });
  }
  for (const text of extraDeliverables) {
    const key = text.toLowerCase();
    if (!text.trim() || seen.has(key)) continue;
    seen.add(key);
    lines.push({ id: uid("ql"), text, hours: 3 });
  }
  const work = lines.reduce((n, l) => n + l.hours, 0);
  lines.push({ id: uid("ql"), text: "Two rounds of revisions and project management", hours: Math.max(2, Math.round(work * 0.1 * 2) / 2) });
  return lines;
}

/** Milestone amounts always add up to the total: the last one takes the rounding. */
export function spreadMilestones(milestones: Milestone[], total: number): Milestone[] {
  let paid = 0;
  return milestones.map((m, i) => {
    const amount = i === milestones.length - 1 ? total - paid : roundTo((total * m.percent) / 100, 50);
    paid += amount;
    return { ...m, amount };
  });
}

export function buildMilestones(args: {
  lines: QuoteLine[];
  total: number;
  projectType: ProjectType;
  deadline?: string;
  now: number;
}): Milestone[] {
  const { lines, total, projectType, deadline, now } = args;
  const hours = lines.reduce((n, l) => n + l.hours, 0);
  const deadlineMs = deadline && /^\d{4}-\d{2}-\d{2}$/.test(deadline) ? Date.parse(`${deadline}T00:00:00Z`) : NaN;
  const spanDays = Number.isFinite(deadlineMs) && deadlineMs > now + 3 * DAY ? Math.round((deadlineMs - now) / DAY) : Math.max(7, Math.ceil((hours / HOURS_PER_DAY) * 1.5));
  const percents = [30, 40, 30];
  const names = MILESTONE_NAMES[projectType];
  // Describe each milestone by the work that falls in its share of the hours.
  let cumulative = 0;
  const draft: Milestone[] = percents.map((percent, i) => {
    const from = (hours * percents.slice(0, i).reduce((a, b) => a + b, 0)) / 100;
    const to = from + (hours * percent) / 100;
    const inside: string[] = [];
    cumulative = 0;
    for (const l of lines) {
      const mid = cumulative + l.hours / 2;
      cumulative += l.hours;
      if (mid >= from && mid < to + (i === 2 ? 1 : 0)) inside.push(l.text);
    }
    const shown = inside.slice(0, 3).join(", ") + (inside.length > 3 ? ` and ${inside.length - 3} more` : "");
    const due = iso(now + Math.round((spanDays * percents.slice(0, i + 1).reduce((a, b) => a + b, 0)) / 100) * DAY);
    return { id: uid("ms"), title: names[i], description: shown || "Review and sign-off", percent, amount: 0, due };
  });
  return spreadMilestones(draft, total);
}

export const DEFAULT_TERMS = (version: number, percents: number[]): string[] => [
  `The price covers only the confirmed requirements in the approved brief (version ${version}).`,
  "Two rounds of revisions are included. Extra rounds are quoted separately.",
  "Anything that is not in the approved brief goes through a change request, which the client approves before any work starts.",
  `Payment is due when each milestone is approved: ${percents.map((p) => `${p}%`).join(", ")}.`,
  "Files and rights pass to the client when the final payment is received.",
  "Either side can cancel with written notice. Work done up to that point is paid for.",
];

export function buildQuote(args: {
  points: Point[];
  projectType: ProjectType;
  baseVersion: number;
  deliverables?: string[];
  rate?: number;
  deadline?: string;
  now?: number;
}): QuoteDoc {
  const now = args.now ?? Date.now();
  const rate = args.rate && args.rate > 0 ? args.rate : DEFAULT_RATE;
  const lines = buildLines(args.points, args.projectType, args.deliverables);
  const hours = lines.reduce((n, l) => n + l.hours, 0);
  const total = priceFor(hours, rate);
  const milestones = buildMilestones({ lines, total, projectType: args.projectType, deadline: args.deadline, now });
  const exclusions = args.points
    .filter((p) => p.label !== "confirmed")
    .map((p) => (p.label === "unclear" ? `${p.title}: wording is still vague` : `${p.title}: not decided yet`));
  return {
    revision: 1,
    status: "draft",
    baseVersion: args.baseVersion,
    currency: "INR",
    rate,
    lines,
    hours,
    total,
    milestones,
    validUntil: iso(now + 14 * DAY),
    terms: DEFAULT_TERMS(args.baseVersion, milestones.map((m) => m.percent)),
    exclusions: [...new Set(exclusions)].slice(0, 12),
    createdAt: now,
    updatedAt: now,
  };
}

/** Recompute totals and milestone amounts after any edit. */
export function recalc(q: QuoteDoc): QuoteDoc {
  const hours = q.lines.reduce((n, l) => n + l.hours, 0);
  const total = priceFor(hours, q.rate);
  return { ...q, hours, total, milestones: spreadMilestones(q.milestones, total) };
}

export const percentTotal = (ms: Pick<Milestone, "percent">[]) => ms.reduce((n, m) => n + m.percent, 0);
