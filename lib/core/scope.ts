import type { Point } from "./types";
import { uid } from "./types";
import { estimateHours, leadingCount, priceFor, unitHours, withoutCount, workingDays } from "./estimate";

/**
 * Scope change detector.
 * Compares what the client wrote in a new message with the requirements in the
 * approved brief and sorts every point into: new work, a change to something
 * agreed, an item that clears up an open question, something already covered,
 * or wording that is still too vague to price.
 */

export type ChangeKind = "new" | "changed" | "resolved" | "unclear" | "covered" | "info";

export interface ChangeItem {
  id: string;
  kind: ChangeKind;
  category: Point["category"];
  title: string;
  /** The client's own words from the new message. */
  quote?: string;
  /** What this means for the project, in plain language. */
  detail: string;
  /** What the brief said before, for changes. */
  was?: string;
  /** Extra hours this item adds. Zero for items that cost nothing extra. */
  hours: number;
}

export interface ScopeComparison {
  items: ChangeItem[];
  extraHours: number;
}

const STOP = new Set(["a", "an", "the", "of", "for", "and", "to", "with", "on", "in", "our", "my", "client", "section", "page"]);
const tokens = (s: string) =>
  new Set(
    s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w && !STOP.has(w) && !/^\d+$/.test(w)).map((w) => w.replace(/s$/, ""))
  );

function similar(a: string, b: string): boolean {
  const ta = tokens(a);
  const tb = tokens(b);
  if (!ta.size || !tb.size) return false;
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared++;
  return shared / Math.min(ta.size, tb.size) >= 0.6;
}

const SINGLE_VALUE = new Set<Point["category"]>(["timeline", "budget"]);

export function compareToBrief(approved: Point[], incoming: Point[]): ScopeComparison {
  const agreed = approved.filter((p) => p.label === "confirmed");
  const open = approved.filter((p) => p.label !== "confirmed");
  const items: ChangeItem[] = [];
  const add = (p: Point, kind: ChangeKind, detail: string, hours = 0, was?: string) =>
    items.push({ id: uid("ci"), kind, category: p.category, title: p.title, quote: p.quote, detail, hours, was });

  // One phrase can produce two points ("8 social media posts" and "social media posts"). Keep the more
  // specific one, so the same words are never priced twice.
  const said = incoming.filter((p) => p.label !== "missing");
  const quoteOf = (p: Point) => (p.quote ?? "").toLowerCase().trim();
  const specific = said.filter((p, i) => {
    const q = quoteOf(p);
    if (q.length < 3 || SINGLE_VALUE.has(p.category) || p.category === "content") return true;
    return !said.some((o, j) => {
      if (j === i || SINGLE_VALUE.has(o.category) || o.category === "content") return false;
      const oq = quoteOf(o);
      return oq.includes(q) && (oq.length > q.length || j < i);
    });
  });

  for (const p of specific) {
    if (p.label === "unclear") {
      add(p, "unclear", p.note ? `Still vague (${p.note}). Ask before pricing this.` : "Still vague. Ask before pricing this.");
      continue;
    }

    // Deadline and budget hold one value each, so any different value is a change.
    if (SINGLE_VALUE.has(p.category)) {
      const before = agreed.find((a) => a.category === p.category);
      if (before) {
        if (before.title.toLowerCase() === p.title.toLowerCase()) add(p, "covered", "Same as the approved brief.");
        else add(p, "changed", p.category === "timeline" ? "The date has moved." : "The budget has changed.", 0, before.title);
      } else if (open.some((o) => o.category === p.category)) add(p, "resolved", "Answers a point that was open in the brief.");
      else add(p, "new", "Not in the approved brief.");
      continue;
    }

    // The client supplying or already having something is useful, but it adds no work.
    if (p.category === "content") {
      add(p, "info", "Noted. No extra build work.");
      continue;
    }

    const same = agreed.find((a) => a.category === p.category && similar(a.title, p.title));
    if (same) {
      const was = leadingCount(same.title);
      const now = leadingCount(p.title);
      if (was !== null && now !== null && was !== now && withoutCount(same.title) === withoutCount(p.title)) {
        const more = now - was;
        add(p, "changed", more > 0 ? `${more} more than agreed.` : `${Math.abs(more)} fewer than agreed.`, more > 0 ? Math.round(more * unitHours(p.title) * 2) / 2 : 0, same.title);
      } else add(p, "covered", "Already in the approved brief.");
      continue;
    }
    const answered = open.find((o) => o.category === p.category && similar(o.title, p.title));
    if (answered) {
      add(p, "resolved", "Answers a point that was open in the brief.");
      continue;
    }
    const hours = estimateHours(p);
    add(p, "new", hours > 0 ? "Not in the approved brief, so it is extra work." : "Not in the approved brief.", hours);
  }

  const order: Record<ChangeKind, number> = { changed: 0, new: 1, unclear: 2, resolved: 3, covered: 4, info: 5 };
  items.sort((a, b) => order[a.kind] - order[b.kind]);
  const extraHours = items.filter((i) => i.kind === "new" || i.kind === "changed").reduce((n, i) => n + i.hours, 0);
  return { items, extraHours };
}

export interface ChangeTotals {
  hours: number;
  cost: number;
  days: number;
}

export function totalsFor(items: Pick<ChangeItem, "kind" | "hours">[], rate: number): ChangeTotals {
  const hours = items.filter((i) => i.kind === "new" || i.kind === "changed").reduce((n, i) => n + (i.hours || 0), 0);
  return { hours, cost: priceFor(hours, rate), days: workingDays(hours) };
}

const money = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** The plain-language summary the freelancer can edit before sending. */
export function draftSummary(args: { items: ChangeItem[]; rate: number; baseVersion: number; client?: string }): string {
  const { items, rate, baseVersion, client } = args;
  const t = totalsFor(items, rate);
  const count = (k: ChangeKind) => items.filter((i) => i.kind === k).length;
  const lines: string[] = [];
  lines.push(`${client ? `${client}, ` : ""}thanks for the new message. I compared it with the approved brief (version ${baseVersion}).`);
  const bits: string[] = [];
  if (count("covered")) bits.push(`${count("covered")} item${count("covered") === 1 ? " is" : "s are"} already covered`);
  if (count("resolved")) bits.push(`${count("resolved")} answer${count("resolved") === 1 ? "s" : ""} an open question`);
  if (count("new")) bits.push(`${count("new")} ${count("new") === 1 ? "is" : "are"} new`);
  if (count("changed")) bits.push(`${count("changed")} change${count("changed") === 1 ? "s" : ""} something we agreed`);
  if (bits.length) lines.push(`${bits[0][0].toUpperCase()}${bits[0].slice(1)}${bits.length > 1 ? `, ${bits.slice(1).join(", ")}` : ""}.`);
  if (t.hours > 0) lines.push(`The extra work is about ${t.hours} hours at ${money(rate)} an hour, so ${money(t.cost)}, and it adds about ${t.days} working day${t.days === 1 ? "" : "s"} to the schedule.`);
  else lines.push("None of this needs extra work, so the price and schedule stay the same.");
  if (count("unclear")) lines.push(`${count("unclear")} request${count("unclear") === 1 ? " is" : "s are"} still too vague to price. I will ask about ${count("unclear") === 1 ? "it" : "them"} separately.`);
  lines.push("Nothing starts until you approve this change.");
  return lines.join(" ");
}
