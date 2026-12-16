import * as chrono from "chrono-node";
import type { Category, Label, Point, ProjectType } from "./types";
import { uid } from "./types";
import { VAGUE_TERMS } from "./vague";
import { contains, overlaps } from "./quote";
import { digitiseCount, findHinglishContent, findHinglishDates, findHinglishMoney } from "./hinglish";

/**
 * Rule engine (step 02). Deterministic and testable; it also keeps the app
 * useful when the AI service is down. Every point it creates is cut directly
 * out of the request, so its quote is always exact.
 */

const L = "[\\p{L}\\p{N}_]";
const bound = (p: string, flags = "giu") => new RegExp(`(?<!${L})(?:${p})(?!${L})`, flags);

export interface Draft {
  label: Label;
  category: Category;
  title: string;
  span: [number, number];
  note?: string;
  question?: string;
  weight?: number;
  kind: "project" | "feature" | "content" | "platform" | "pages" | "money" | "date" | "vague" | "hedge";
}

const LEFT_OK = new Set([
  "show", "shows", "showing", "have", "has", "add", "include", "includes", "need", "needs",
  "want", "wants", "with", "build", "create", "make", "display", "list", "allow", "support",
  "integrate", "enable", "a", "an", "the", "our", "my", "some", "online", "proper", "own", "full",
]);

function expandLeft(text: string, start: number, max = 3): number {
  let s = start;
  for (let i = 0; i < max; i++) {
    const m = /([\p{L}']+)[ \t]+$/u.exec(text.slice(0, s));
    if (!m || !LEFT_OK.has(m[1].toLowerCase())) break;
    s = m.index;
  }
  return s;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- Project subject ----------
const PROJECT_CORE =
  "(?:(?:e-?commerce|online|business|company|personal|portfolio|static|wordpress|shopify|simple|small)\\s+)?" +
  "(?:web\\s?site|web\\s?app(?:lication)?|landing page|online (?:store|shop)|mobile app(?:lication)?|android app|ios app|app|application|portal|logo|brand identity|social media posts?|poster|brochure|flyers?|banners?|pamphlets?|(?:visiting|business|invitation|wedding) cards?|catalogue|thumbnails?|packaging|reels?|presentation|software|dashboard)";
const PROJECT_RE = bound(PROJECT_CORE);
const OWNER_NOUNS = new Set([
  "studio", "shop", "store", "business", "company", "startup", "restaurant", "clinic", "salon",
  "gym", "school", "brand", "cafe", "café", "agency", "event", "fest", "club", "center", "centre",
  "team", "firm", "academy", "hotel", "boutique", "classes", "coaching", "society", "trust", "ngo",
]);

function findProject(text: string): Draft | null {
  PROJECT_RE.lastIndex = 0;
  const m = PROJECT_RE.exec(text);
  if (!m) return null;
  let end = m.index + m[0].length;
  const after = /^\s+for\s+(?:(?:our|my|a|an|the|his|her|their)\s+)?([\p{L}'-]+)(\s+[\p{L}'-]+)?/iu.exec(text.slice(end));
  if (after && !/^(which|that|this|it|you|me|us|them)$/i.test(after[1])) {
    const second = after[2]?.trim().toLowerCase();
    end += second && OWNER_NOUNS.has(second) ? after[0].length : after[0].length - (after[2]?.length ?? 0);
  }
  const quote = text.slice(m.index, end);
  const title = cap(
    quote
      .replace(/\b(our|my|his|her|their)\s+([\p{L}'-]+)/iu, (_m, _p, noun: string) =>
        /s$/i.test(noun) ? `the client's ${noun}` : `a ${noun}`
      )
      .replace(/\s+/g, " ")
  );
  return { label: "confirmed", category: "project", title, span: [m.index, end], kind: "project" };
}

// ---------- Features ----------
const FEATURES: [string, string, Category?][] = [
  ["contact (?:us )?form|enquiry form|inquiry form|contact page", "Contact form"],
  ["menu(?: card)?", "Menu section"],
  ["gallery|portfolio section", "Photo gallery"],
  ["blog", "Blog"],
  ["log ?in|sign ?up|login|signup|user accounts?|registration", "User login and sign-up"],
  ["payment gateway|online payments?|payments?|razorpay|stripe|paypal|upi", "Online payments"],
  ["booking|appointments?|reservations?", "Bookings or appointments"],
  ["shopping cart|cart|checkout", "Cart and checkout"],
  ["product (?:catalog(?:ue)?|listings?|pages?)|products? list", "Product catalogue"],
  ["search(?: bar)?", "Search"],
  ["admin (?:panel|dashboard)|cms|content management", "Admin panel"],
  ["live chat|chat ?bot|whatsapp (?:button|chat|integration)", "Chat or WhatsApp button"],
  ["newsletter|email subscription", "Newsletter sign-up"],
  ["google maps?|maps?|directions", "Map and directions"],
  ["testimonials|customer reviews|reviews section", "Testimonials"],
  ["about (?:us )?(?:page|section)", "About page"],
  ["multi-?lingual|multiple languages|hindi and english|english and hindi", "Multiple languages"],
  ["push notifications?|notifications?", "Notifications"],
  ["order tracking|track (?:their |the )?orders?", "Order tracking"],
  ["inventory", "Inventory management"],
  ["faq", "FAQ section"],
  ["social media (?:links|integration|icons)|instagram feed", "Social media links"],
  ["dark mode", "Dark mode"],
  ["analytics", "Analytics"],
  ["invoices?|billing", "Invoices or billing"],
  ["video(?:s)? section|videos?", "Videos"],
  ["online ordering|order online|place orders?", "Online ordering"],
  ["workout plans?|diet plans?|meal plans?", "Plans for users"],
  ["progress tracking|track (?:their |my )?progress", "Progress tracking"],
  ["certificates?", "Certificates"],
  ["quiz(?:zes)?", "Quizzes"],
];

// ---------- Content provided by the client ----------
const CONTENT_SEND = bound(
  "(?:we(?:'|’)?ll|we will|i(?:'|’)?ll|i will|we can|i can|we(?:'|’)?re going to|will)\\s+(?:send|provide|share|give|supply|write|arrange)\\s+(?:you\\s+)?(?:the\\s+|our\\s+|all\\s+(?:the\\s+)?|some\\s+|my\\s+)?([\\p{L}-]+(?:\\s+and\\s+[\\p{L}-]+)?)"
);
const CONTENT_HAVE = bound(
  "(?:we|i)\\s+(?:already\\s+)?(?:have|got)\\s+(?:a\\s+|an\\s+|our\\s+|the\\s+|my\\s+)?(logo|content|photos|images|pictures|text|copy|brand guidelines|domain|hosting|designs?|figma)"
);
const BUILDER_DOES = bound(
  "you\\s+(?:will|should|need to|have to|can)\\s+(?:also\\s+)?(write|create|design|provide|handle|manage|arrange)\\s+(?:the\\s+|our\\s+|all\\s+)?([\\p{L}-]+)"
);

// ---------- Platforms and tech ----------
const PLATFORMS: [string, string][] = [
  ["android and ios|ios and android|both android and ios|both platforms|cross[- ]platform", "Android and iOS"],
  ["android", "Android"],
  ["ios|iphone", "iOS"],
  ["wordpress", "Built with WordPress"],
  ["shopify", "Built on Shopify"],
  ["wix", "Built on Wix"],
  ["webflow", "Built on Webflow"],
  ["react native", "React Native"],
  ["flutter", "Flutter"],
  ["next\\.?js|react", "React / Next.js"],
  ["laravel|php", "PHP / Laravel"],
  ["firebase", "Firebase"],
  ["django|python", "Python / Django"],
  ["responsive|mobile[- ]friendly", "Works on mobile screens"],
];

const PAGES_RE = bound(
  "(?:\\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|ek|teen|char|chaar|paanch|panch|chhe|saat|aath|nau|bees|do(?=\\s+(?:pages?|screens?|sections?|posts?|reels?|banners?|logos?|videos?|designs?|flyers?|slides?)))(?:\\s*(?:-|to)\\s*\\d{1,3})?[ -]?(?:[\\p{L}]+\\s+){0,2}?(?:pages?|screens?|sections?|posts?|reels?|banners?|logos?|videos?|products?|designs?|flyers?|slides?|illustrations?|articles?|posters?|brochures?|pamphlets?|thumbnails?|(?:visiting|business|invitation|wedding) cards?)"
);

const MONEY_RE =
  /(?<![\p{L}\p{N}])(?:(around|approx\.?|approximately|about|roughly|under|below|upto|up to|max(?:imum)?|within|~)\s*)?((?:₹|rs\.?|inr|\$|usd|€|eur|£)\s*)?(\d+(?:,\d+)*(?:\.\d+)?)\s*(k|lakhs?|lacs?|lakh|thousand|cr|crores?|l)?(?:\s*(₹|rs\.?|inr|rupees|\$|usd|dollars|€|eur|euros|£))?(?![\p{L}\p{N}])/giu;
const NOT_MONEY_AFTER = /^\s*(?:pages?|screens?|sections?|days?|weeks?|months?|years?|hours?|products?|items?|users?|people|members|%|percent|am|pm|photos?|images?|posts?|videos?|jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*|st|nd|rd|th)\b/i;
const MONTH_BEFORE = /(?:jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*)\.?\s*,?\s*(?:\d{1,2}(?:st|nd|rd|th)?\s*,?\s*)?$/i;

function findMoney(text: string): Draft[] {
  const out: Draft[] = [];
  for (const m of text.matchAll(MONEY_RE)) {
    const idx = m.index ?? 0;
    const [full, hedgeWord, preCur, , unit, postCur] = m;
    const after = text.slice(idx + full.length);
    if (NOT_MONEY_AFTER.test(after)) continue;
    const windowBefore = text.slice(Math.max(0, idx - 40), idx);
    if (MONTH_BEFORE.test(windowBefore)) continue;
    const before = windowBefore.split(/[.,;!?\n]/).pop()!.toLowerCase();
    const context = /(budget|cost|price|pay|charge|quote|rate|fees?|spend|afford)/.test(before);
    const currency = !!(preCur || postCur);
    if (!currency && /^(19|20)\d\d$/.test(m[3])) continue;
    const unitOk = !!unit && unit.toLowerCase() !== "l";
    if (!currency && !unitOk && !context) continue;
    const hedged = !!hedgeWord || /flexible|negotiable|approx/i.test(text.slice(idx, idx + full.length + 25));
    const quote = full.trim();
    const span: [number, number] = [idx + (full.length - full.trimStart().length), idx + full.trimEnd().length];
    if (currency && !hedged) {
      out.push({ label: "confirmed", category: "budget", title: `Budget: ${quote}`, span, kind: "money" });
    } else {
      out.push({
        label: "unclear",
        category: "budget",
        title: "Budget",
        span,
        note: `“${quote}”: ${!currency ? "currency" : "exact amount"} and what it covers not stated`,
        question: `Is the budget of ${quote} a fixed amount, in which currency, and what should it cover?`,
        weight: 8,
        kind: "money",
      });
    }
  }
  return out;
}

const SKIP_DATE = /^(may|march|sat|sun|mon|wed|second|might|now|a minute)$/i;

function findDates(text: string, now: Date, taken: Draft[]): Draft[] {
  const out: Draft[] = [];
  let results: chrono.ParsedResult[] = [];
  try {
    results = chrono.parse(text, now, { forwardDate: true });
  } catch {
    return out;
  }
  for (const r of results) {
    const raw = r.text.trim();
    if (raw.length < 3 || SKIP_DATE.test(raw) || /^\d+$/.test(raw)) continue;
    const span: [number, number] = [r.index, r.index + r.text.length];
    if (taken.some((d) => overlaps(d.span, span))) continue;
    const certain = r.start.isCertain("day") && r.start.isCertain("month");
    const relative = /\b(in|within|next|this|after|tomorrow|today|tonight|weeks?|days?|months?)\b/i.test(raw);
    if (certain && !relative) {
      const d = r.start.date();
      const pretty = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
      out.push({ label: "confirmed", category: "timeline", title: `Date: ${pretty}`, span, kind: "date" });
    } else {
      out.push({
        label: "unclear",
        category: "timeline",
        title: "Deadline",
        span,
        note: relative ? `“${raw}”: relative date, no calendar day` : `“${raw}”: no exact date`,
        question: "What exact calendar date should it be ready by?",
        weight: 10,
        kind: "date",
      });
    }
  }
  return out;
}

function clauseEnd(text: string, from: number): number {
  const rest = text.slice(from);
  const stop = rest.search(/[.,;!?\n]/);
  let end = from + (stop === -1 ? rest.length : stop);
  const words = text.slice(from, end).split(/\s+/);
  if (words.length > 9) end = from + words.slice(0, 9).join(" ").length;
  return end;
}

export function runRules(text: string, _type: ProjectType, now = new Date()): Point[] {
  const drafts: Draft[] = [];

  const project = findProject(text);
  if (project) drafts.push(project);

  // Features: first occurrence of each.
  for (const [pattern, title, category] of FEATURES) {
    const re = bound(pattern);
    const m = re.exec(text);
    if (!m) continue;
    const start = expandLeft(text, m.index);
    const span: [number, number] = [start, m.index + m[0].length];
    if (project && contains(project.span, span)) continue;
    if (drafts.some((d) => d.kind === "feature" && overlaps(d.span, span))) continue;
    drafts.push({ label: "confirmed", category: category ?? "feature", title, span, kind: "feature" });
  }

  for (const m of text.matchAll(CONTENT_SEND)) {
    const what = m[1].toLowerCase();
    if (/^(you|it|this|that|a|an|the|me|us|them|details?|more|reply)$/.test(what)) continue;
    drafts.push({
      label: "confirmed",
      category: "content",
      title: `Client provides ${what}`,
      span: [m.index ?? 0, (m.index ?? 0) + m[0].length],
      kind: "content",
    });
  }
  for (const m of text.matchAll(CONTENT_HAVE)) {
    drafts.push({
      label: "confirmed",
      category: "content",
      title: `Client already has ${m[1].toLowerCase()}`,
      span: [m.index ?? 0, (m.index ?? 0) + m[0].length],
      kind: "content",
    });
  }
  for (const m of text.matchAll(BUILDER_DOES)) {
    drafts.push({
      label: "confirmed",
      category: "role",
      title: `Builder will ${m[1].toLowerCase()} ${m[2].toLowerCase()}`,
      span: [m.index ?? 0, (m.index ?? 0) + m[0].length],
      kind: "content",
    });
  }

  for (const [pattern, title] of PLATFORMS) {
    const m = bound(pattern).exec(text);
    if (!m) continue;
    const span: [number, number] = [m.index, m.index + m[0].length];
    if (drafts.some((d) => (d.kind === "platform" || d.kind === "project") && overlaps(d.span, span))) continue;
    drafts.push({ label: "confirmed", category: "platform", title, span, kind: "platform" });
  }

  for (const m of text.matchAll(PAGES_RE)) {
    drafts.push({
      label: "confirmed",
      category: "deliverable",
      title: cap(digitiseCount(m[0].trim())),
      span: [m.index ?? 0, (m.index ?? 0) + m[0].length],
      kind: "pages",
    });
  }

  drafts.push(...findHinglishContent(text).filter((d) => !drafts.some((x) => x.kind === "content" && overlaps(x.span, d.span))));

  const hiMoney = findHinglishMoney(text).filter((d) => !drafts.some((x) => x.kind === "pages" && overlaps(x.span, d.span)));
  const money = findMoney(text).filter(
    (d) => !drafts.some((x) => x.kind === "pages" && overlaps(x.span, d.span)) && !hiMoney.some((x) => overlaps(x.span, d.span))
  );
  drafts.push(...hiMoney, ...money);
  const hiDates = findHinglishDates(text, now).filter((d) => !drafts.some((x) => (x.kind === "money" || x.kind === "pages") && overlaps(x.span, d.span)));
  drafts.push(...hiDates);
  drafts.push(...findDates(text, now, drafts.filter((d) => d.kind === "money" || d.kind === "pages" || d.kind === "date")));

  // Vague terms and hedges (one point per term, first occurrence).
  for (const v of VAGUE_TERMS) {
    const m = bound(v.pattern).exec(text);
    if (!m) continue;
    let span: [number, number] = [m.index, m.index + m[0].length];
    if (drafts.some((d) => (d.kind === "money" || d.kind === "date" || d.kind === "vague" || d.kind === "hedge") && overlaps(d.span, span))) continue;
    const term = m[0];
    if (v.hedge) {
      span = [m.index, Math.max(span[1], clauseEnd(text, m.index))];
      // A feature inside a hedged clause becomes Unclear instead of Confirmed.
      const hedgedFeatures = drafts.filter((d) => (d.kind === "feature" || d.kind === "platform") && contains(span, d.span) && d.label === "confirmed");
      if (hedgedFeatures.length) {
        for (const f of hedgedFeatures) {
          f.label = "unclear";
          f.note = `mentioned with “${term}”: optional?`;
          f.question = `Is the ${f.title.toLowerCase()} required in the first version, or optional?`;
          f.weight = 6.5;
        }
        continue;
      }
    }
    const quote = text.slice(span[0], span[1]);
    drafts.push({
      label: "unclear",
      category: v.category,
      title: v.topic,
      span,
      note: `“${term}”: ${v.reason}`,
      question: v.question.replace("{term}", v.hedge ? quote.trim() : term),
      weight: v.weight,
      kind: v.hedge ? "hedge" : "vague",
    });
  }

  return drafts
    .sort((a, b) => a.span[0] - b.span[0])
    .map((d) => ({
      id: uid(),
      label: d.label,
      category: d.category,
      title: d.title,
      quote: text.slice(d.span[0], d.span[1]),
      span: d.span,
      note: d.note,
      question: d.question,
      weight: d.weight,
      source: "rules" as const,
      quoteStatus: "found" as const,
    }));
}
