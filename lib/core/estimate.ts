import type { Category } from "./types";

/**
 * Rough effort per requirement. These are starting numbers the freelancer
 * edits before anything is sent, so they are written to be easy to explain:
 * one list of typical hours per feature, per deliverable and per platform.
 */
export const HOURS_PER_DAY = 6;
export const DEFAULT_RATE = 1000;

const roundHalf = (n: number) => Math.round(n * 2) / 2;

const FEATURE_HOURS: [RegExp, number][] = [
  [/payment/i, 10], [/login|sign-?up|accounts?/i, 8], [/booking|appointment|reservation/i, 10],
  [/cart|checkout/i, 12], [/admin/i, 14], [/blog/i, 6], [/search/i, 4], [/chat|whatsapp/i, 3],
  [/newsletter/i, 2], [/map|directions/i, 2], [/language/i, 8], [/notification/i, 6],
  [/inventory/i, 14], [/analytics/i, 4], [/gallery/i, 3], [/testimonial/i, 2], [/faq/i, 2],
  [/video/i, 3], [/contact/i, 2], [/about/i, 3], [/certificate/i, 6], [/quiz/i, 8],
  [/progress/i, 8], [/plans?/i, 6], [/online ordering|order/i, 12], [/tracking/i, 10],
  [/catalogue|catalog|product/i, 8], [/invoice|billing/i, 8], [/dark mode/i, 3], [/social/i, 1],
  [/menu/i, 3],
];

const UNIT_HOURS: [RegExp, number][] = [
  [/logo/i, 6], [/posts?/i, 1.5], [/pages?/i, 4], [/screens?/i, 5], [/banners?/i, 1.5], [/reels?/i, 3],
  [/flyers?|posters?|pamphlets?/i, 2.5], [/videos?/i, 4], [/slides?/i, 1], [/cards?/i, 2.5],
  [/sections?/i, 2], [/illustrations?/i, 3], [/articles?/i, 2], [/thumbnails?/i, 1.5], [/brochure/i, 6],
];

const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, a: 1, an: 1 };

/** The number at the start of a title ("5 social media posts" -> 5), or null. */
export function leadingCount(title: string): number | null {
  const t = title.trim().toLowerCase();
  const d = /^(\d{1,3})(?:\s*(?:-|to)\s*(\d{1,3}))?\b/.exec(t);
  if (d) return Number(d[2] ?? d[1]);
  const w = /^([a-z]+)\b/.exec(t);
  return w && w[1] in WORDS ? WORDS[w[1]] : null;
}

/** The title without its count, so "5 posts" and "8 posts" can be recognised as the same thing. */
export function withoutCount(title: string): string {
  return title.toLowerCase().replace(/^(?:\d{1,3}(?:\s*(?:-|to)\s*\d{1,3})?|one|two|three|four|five|six|seven|eight|nine|ten)\s+/, "").trim();
}

export function unitHours(title: string): number {
  return UNIT_HOURS.find(([re]) => re.test(title))?.[1] ?? 3;
}

export function baselineHours(projectType: "website" | "mobile_app" | "general"): number {
  return projectType === "website" ? 10 : projectType === "mobile_app" ? 24 : 3;
}

/** Typical hours for one requirement. Zero means "no extra build work". */
export function estimateHours(p: { category: Category; title: string }): number {
  const t = p.title;
  switch (p.category) {
    case "feature":
      return roundHalf(FEATURE_HOURS.find(([re]) => re.test(t))?.[1] ?? 4);
    case "deliverable":
      return roundHalf((leadingCount(t) ?? 1) * unitHours(t));
    case "project":
      return UNIT_HOURS.some(([re]) => re.test(t)) && !/page|screen|section/i.test(t) ? roundHalf(unitHours(t)) : 0;
    case "platform":
      if (/android and ios/i.test(t)) return 40;
      if (/^(android|ios)$/i.test(t)) return 24;
      if (/mobile screens/i.test(t)) return 4;
      return 3;
    case "style":
      return 2;
    case "role":
      return /^builder will/i.test(t) ? 6 : 0;
    case "content":
    case "timeline":
    case "budget":
      return 0;
    default:
      return 2;
  }
}

export const roundTo = (n: number, step: number) => Math.round(n / step) * step;

export function priceFor(hours: number, rate: number): number {
  return roundTo(hours * rate, 50);
}

export function workingDays(hours: number): number {
  return hours > 0 ? Math.max(1, Math.ceil(hours / HOURS_PER_DAY)) : 0;
}
