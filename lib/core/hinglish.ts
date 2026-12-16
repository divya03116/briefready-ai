import type { Draft } from "./rules";

/**
 * Hinglish and chat-style input (Round 2 improvement 2).
 * Clients often write Hindi in Latin letters mixed with English, with short
 * words and loose spelling: "15 hazaar tak", "kal tak chahiye", "tmrw pls".
 * These finders read that style. Every match is cut straight out of the
 * request, so the quote check still holds.
 */

const L = "[\\p{L}\\p{N}_]";
const bound = (p: string, flags = "giu") => new RegExp(`(?<!${L})(?:${p})(?!${L})`, flags);

/** Hindi number words in Latin letters, with the usual spelling variants. */
export const NUMBER_WORDS: Record<string, number> = {
  ek: 1, aik: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, paach: 5,
  chhe: 6, chhah: 6, che: 6, saat: 7, sat: 7, aath: 8, ath: 8, nau: 9, das: 10, dus: 10,
  gyarah: 11, barah: 12, baarah: 12, terah: 13, chaudah: 14, pandrah: 15, pandra: 15,
  solah: 16, satrah: 17, atharah: 18, bees: 20, pachchis: 25, pacchis: 25, tees: 30,
  chalis: 40, pachaas: 50, pachas: 50, dedh: 1.5, dhai: 2.5, adha: 0.5, aadha: 0.5, sawa: 1.25,
};
const WORD_ALT = Object.keys(NUMBER_WORDS).sort((a, b) => b.length - a.length).join("|");
const NUM = `(?:\\d+(?:[.,]\\d+)*|${WORD_ALT})`;

function numberValue(token: string): number {
  const t = token.toLowerCase();
  if (t in NUMBER_WORDS) return NUMBER_WORDS[t];
  return Number(t.replace(/,/g, ""));
}

const fmtINR = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const pretty = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

// ---------- Language detection ----------
const MARKERS = new Set([
  "hai", "hain", "hoga", "hogi", "honge", "chahiye", "chahie", "chaiye", "chahiyee", "nahi", "nhi", "nai",
  "kya", "kaise", "kab", "kitna", "kitne", "kitni", "mujhe", "mereko", "mere", "meri", "mera", "hamara",
  "hamari", "humara", "humari", "hamare", "aap", "aapko", "tum", "tumhe", "tumhara", "bhai", "yaar", "karo", "karna",
  "kar", "banao", "banana", "banwana", "banani", "bana", "dena", "dedo", "de", "liye", "mein", "main", "aur", "bhi",
  "toh", "kuch", "kuchh", "bahut", "thoda", "abhi", "jaldi", "jldi", "sasta", "sasti", "paisa", "paise", "rupay",
  "rupaye", "hazaar", "hazar", "lakh", "tak", "wala", "wali", "jaisa", "jaise", "bhejunga", "bhejenge", "dunga",
  "denge", "lagega", "lagenge", "chalega", "dekhte", "dekhenge", "shayad", "agle", "kal", "parso", "din", "hafte",
  "mahine", "accha", "achha", "acha", "theek", "thik", "sahi", "zyada", "jyada", "kam", "ho", "jaye", "sakta",
]);
// Words that are also ordinary English: they do not count towards the detection.
const AMBIGUOUS = new Set(["de", "ho", "kar", "main", "mein", "kam", "tak", "bana", "do", "din", "kal", "sat", "lakh"]);

export type Language = "english" | "hinglish";

export function detectLanguage(text: string): Language {
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const hits = new Set<string>();
  for (const w of words) if (MARKERS.has(w) && !AMBIGUOUS.has(w)) hits.add(w);
  return hits.size >= 2 ? "hinglish" : "english";
}

export function wordCount(text: string): number {
  return (text.match(/[\p{L}\p{N}]+/gu) ?? []).length;
}

// ---------- Money: "15 hazaar", "do lakh", "dedh lakh", "5000 rupaye" ----------
const HI_MONEY = bound(
  `(?:(?:₹|rs\\.?|inr)\\s*)?(${NUM})\\s*(hazaar|hazar|hajaar|hajar|lakhs?|lacs?|crores?|karod|rupay|rupaye|rupees?|rupiya|rupiye|rs\\.?|₹)`
);
const HEDGE_AFTER = /^\s*(?:tak|tk|ke\s+(?:andar|aas\s?paas|around|lagbhag|kareeb)|aas\s?paas|lagbhag|kareeb|approx|negotiable|flexible|se\s+(?:kam|zyada|jyada)|max)\b/i;
const HEDGE_BEFORE = /(?:around|approx\.?|approximately|lagbhag|kareeb|karib|takriban|max(?:imum)?|upto|up to|under|below|almost|about)\s*$/i;

export function findHinglishMoney(text: string): Draft[] {
  const out: Draft[] = [];
  for (const m of text.matchAll(HI_MONEY)) {
    const idx = m.index ?? 0;
    const numTok = m[1];
    const unit = m[2].toLowerCase().replace(/\.$/, "");
    const digits = /^\d/.test(numTok);
    // The English money finder already reads "2 lakh", "15k" and "rs 500".
    if (digits && /^(lakhs?|lacs?|crores?|rs|₹|rupees?)$/.test(unit)) continue;
    const mult = /^(hazaar|hazar|hajaar|hajar)$/.test(unit) ? 1_000
      : /^(lakhs?|lacs?)$/.test(unit) ? 100_000
      : /^(crores?|karod)$/.test(unit) ? 10_000_000
      : 1;
    const value = numberValue(numTok) * mult;
    if (!Number.isFinite(value) || value <= 0) continue;
    let end = idx + m[0].length;
    const hedgedAfter = HEDGE_AFTER.exec(text.slice(end));
    const hedgedBefore = HEDGE_BEFORE.test(text.slice(Math.max(0, idx - 24), idx));
    const hedged = !!hedgedAfter || hedgedBefore;
    if (hedgedAfter && /^\s*(?:tak|tk)\b/i.test(text.slice(end))) end += /^\s*(?:tak|tk)/i.exec(text.slice(end))![0].length;
    const span: [number, number] = [idx, end];
    const quote = text.slice(span[0], span[1]).trim();
    if (hedged) {
      out.push({
        label: "unclear",
        category: "budget",
        title: "Budget",
        span,
        note: `“${quote}”: ${hedgedAfter && /tak|tk/i.test(hedgedAfter[0]) ? "only an upper limit" : "an approximate amount"}, what it covers is not stated`,
        question: `Is ${fmtINR(value)} a fixed budget or a limit, and what should it cover?`,
        weight: 8,
        kind: "money",
      });
    } else {
      out.push({ label: "confirmed", category: "budget", title: `Budget: ${fmtINR(value)}`, span, kind: "money" });
    }
  }
  return out;
}

// ---------- Dates: "kal tak", "5 din mein", "agle hafte tak", "Diwali se pehle" ----------
const UNIT_DAYS: [RegExp, number][] = [
  [/^(?:din|dino|day|days)$/i, 1],
  [/^(?:hafte|hafta|haftey|haftे|week|weeks)$/i, 7],
  [/^(?:mahine|mahina|mahiney|month|months)$/i, 30],
];
const FESTIVALS =
  "diwali|dipawali|deepavali|dussehra|dasara|navratri|holi|eid|raksha ?bandhan|rakhi|ganesh chaturthi|janmashtami|christmas|new year|pongal|onam|baisakhi|lohri|durga puja|karwa chauth|independence day|republic day";
const WEEKDAYS =
  "somvar|somvaar|mangalvar|mangalwar|budhvar|budhwar|guruvar|guruwar|veervar|shukravar|shukrawar|shanivar|shaniwar|ravivar|raviwar|itwar|itwaar";

interface DateRule {
  re: RegExp;
  /** Returns the approximate date, or null when none can be worked out. */
  approx: (m: RegExpExecArray, now: Date) => Date | null;
}

const DATE_RULES: DateRule[] = [
  {
    // "kal tak", "parso tak", "aaj raat tak", "kal subah tak"
    re: bound("(aaj|aj|kal|parso|narso)(?:\\s+(?:raat|shaam|subah|dopahar))?\\s+(?:tak|tk|ke\\s+andar|se\\s+pehle|ke\\s+pehle)"),
    approx: (m, now) => addDays(now, { aaj: 0, aj: 0, kal: 1, parso: 2, narso: 3 }[m[1].toLowerCase() as "aaj"] ?? 0),
  },
  {
    // chat spellings: "tmrw", "tmr", "2moro", "tonite"
    re: bound("(?:by\\s+)?(tmrw|tmr|tmorow|tomorow|2moro|2mrw|tonite|tnite)"),
    approx: (m, now) => (/^to?nite$/i.test(m[1]) ? addDays(now, 0) : addDays(now, 1)),
  },
  {
    // "5 din mein", "do hafte me", "1 mahine ke andar", "3 din baad"
    re: bound(`(${NUM})\\s*(din|dino|days?|hafte|hafta|haftey|weeks?|mahine|mahina|mahiney|months?)\\s*(?:mein|me|main|ke\\s+andar|andar|ke\\s+bheetar|tak|tk|baad|bad|ke\\s+baad)`),
    approx: (m, now) => {
      const n = numberValue(m[1]);
      const per = UNIT_DAYS.find(([re]) => re.test(m[2]))?.[1] ?? 1;
      return Number.isFinite(n) ? addDays(now, Math.round(n * per)) : null;
    },
  },
  {
    // "agle hafte tak", "is hafte", "aane wale mahine mein", "weekend tak"
    re: bound("(?:(?:agle|agla|aane\\s+wale|aane\\s+wala|is|iss)\\s+(?:hafte|hafta|mahine|mahina|weekend)(?:\\s+(?:tak|tk|mein|me|ke\\s+andar|se\\s+pehle))?|(?:next|this)\\s+(?:week|month|weekend)\\s+(?:tak|tk)|weekend\\s+(?:tak|tk|se\\s+pehle))"),
    approx: (m, now) => (/^(?:agle|agla|aane)/i.test(m[0]) ? addDays(now, /mahin/i.test(m[0]) ? 30 : 7) : null),
  },
  {
    // "mahine ke end tak", "month end tak", "week ke end tak"
    re: bound("(?:(?:is|iss|agle)\\s+)?(?:mahine|month|hafte|week)\\s+(?:ke\\s+)?(?:end|ant|aakhir)\\s+(?:tak|tk|se\\s+pehle)"),
    approx: () => null,
  },
  {
    // "Diwali tak", "by Diwali", "before Eid", "Holi se pehle"
    re: bound(`(?:(?:by|before)\\s+(?:${FESTIVALS})|(?:${FESTIVALS})\\s+(?:tak|tk|se\\s+pehle|ke\\s+pehle|ke\\s+liye|ke\\s+time))`),
    approx: () => null,
  },
  {
    // "shukravar tak", "somvar ko"
    re: bound(`(?:${WEEKDAYS})\\s+(?:tak|tk|se\\s+pehle|ko)`),
    approx: () => null,
  },
  {
    // "eod", "by eow"
    re: bound("(?:by\\s+)?(?:eod|eow|eom)"),
    approx: (m, now) => (/eod/i.test(m[0]) ? addDays(now, 0) : null),
  },
];

export function findHinglishDates(text: string, now: Date): Draft[] {
  const out: Draft[] = [];
  for (const rule of DATE_RULES) {
    rule.re.lastIndex = 0;
    for (const m of text.matchAll(rule.re)) {
      const idx = m.index ?? 0;
      const span: [number, number] = [idx, idx + m[0].length];
      if (out.some((d) => d.span[0] < span[1] && span[0] < d.span[1])) continue;
      const when = rule.approx(m as RegExpExecArray, now);
      const quote = m[0].trim();
      out.push({
        label: "unclear",
        category: "timeline",
        title: "Deadline",
        span,
        note: when
          ? `“${quote}”: relative date, roughly ${pretty(when)}, no calendar day agreed`
          : `“${quote}”: no exact calendar date`,
        question: when
          ? `“${quote}” is roughly ${pretty(when)}. What exact date should it be ready by?`
          : "What exact calendar date should it be ready by?",
        weight: 10,
        kind: "date",
      });
    }
  }
  return out;
}

// ---------- Who provides what ----------
const CONTENT_NOUNS = "photos?|images?|pictures?|logo|content|text|matter|details|menu|data|products?|videos?|material|samples?";
const HI_SEND = bound(
  `(${CONTENT_NOUNS})\\s+(?:(?:main|mai|hum|ham|m|me)\\s+)?(?:bhej\\s+dunga|bhej\\s+denge|bhejunga|bhejenge|bhej\\s+dena|de\\s+dunga|de\\s+denge|dunga|denge|share\\s+karunga|share\\s+karenge|provide\\s+karunga|provide\\s+karenge|send\\s+karunga|send\\s+karenge|send\\s+kar\\s+dunga|mail\\s+karunga)`
);
const HAVE_NOUNS = "logo|content|photos|images|pictures|domain|hosting|designs?|brand guidelines|figma";
const HI_HAVE = bound(
  `(?:mere|hamare|humare|mera|meri|hamara|hamari|humara|humari)\\s+(?:paas|pass)\\s+(?:(?:already|pehle\\s+se)\\s+)?(?:ek\\s+|apna\\s+|apni\\s+)?(${HAVE_NOUNS})(?:\\s+(?:ready|already))?\\s+(?:hai|hain|h)`
);
// "logo mere paas hai": the same thing with the object first.
const HI_HAVE_ALT = bound(
  `(${HAVE_NOUNS})\\s+(?:mere|hamare|humare)\\s+(?:paas|pass)\\s+(?:already\\s+)?(?:hai|hain|h)`
);

export function findHinglishContent(text: string): Draft[] {
  const out: Draft[] = [];
  for (const m of text.matchAll(HI_SEND)) {
    out.push({
      label: "confirmed",
      category: "content",
      title: `Client provides ${m[1].toLowerCase()}`,
      span: [m.index ?? 0, (m.index ?? 0) + m[0].length],
      kind: "content",
    });
  }
  for (const m of [...text.matchAll(HI_HAVE), ...text.matchAll(HI_HAVE_ALT)]) {
    out.push({
      label: "confirmed",
      category: "content",
      title: `Client already has ${m[1].toLowerCase()}`,
      span: [m.index ?? 0, (m.index ?? 0) + m[0].length],
      kind: "content",
    });
  }
  return out;
}

/** Turns a Hindi count word into a digit for point titles: "ek logo" -> "1 logo". */
export function digitiseCount(phrase: string): string {
  return phrase.replace(new RegExp(`^(${WORD_ALT})(?=\\s)`, "i"), (w) => String(numberValue(w)));
}
