import Fuse from "fuse.js";
import type { QuoteStatus } from "./types";

/**
 * Safety gate (F4): checks that a proposed quote really appears in the request.
 * Text is normalised (case, curly quotes, spacing, punctuation) and the match is
 * mapped back to character positions in the original request.
 */
interface NormText {
  norm: string;
  map: number[];
}

const CHAR_MAP: Record<string, string> = {
  "’": "'",
  "‘": "'",
  "“": '"',
  "”": '"',
  "–": "-",
  "—": "-",
};

const WORD_CHAR = /[\p{L}\p{N}'₹$€£]/u;

export function normalize(src: string): NormText {
  let norm = "";
  const map: number[] = [];
  let lastSpace = true;
  for (let i = 0; i < src.length; i++) {
    const ch = (CHAR_MAP[src[i]] ?? src[i]).toLowerCase();
    if (WORD_CHAR.test(ch)) {
      norm += ch;
      map.push(i);
      lastSpace = false;
    } else if (!lastSpace) {
      norm += " ";
      map.push(i);
      lastSpace = true;
    }
  }
  if (norm.endsWith(" ")) {
    norm = norm.slice(0, -1);
    map.pop();
  }
  return { norm, map };
}

export interface QuoteMatch {
  status: Exclude<QuoteStatus, "none">;
  span?: [number, number];
}

function toSpan(t: NormText, start: number, end: number): [number, number] {
  return [t.map[start], t.map[end - 1] + 1];
}

export function locateQuote(request: string, quote: string): QuoteMatch {
  const R = normalize(request);
  const q = normalize(quote).norm.trim();
  if (!q) return { status: "not_found" };

  const exact = R.norm.indexOf(q);
  if (exact >= 0) return { status: "found", span: toSpan(R, exact, exact + q.length) };

  // Fuzzy: compare against windows of similar word count (small typos, spacing).
  if (q.length < 8) return { status: "not_found" };
  const words: { start: number; end: number }[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(R.norm))) words.push({ start: m.index, end: m.index + m[0].length });
  const qLen = q.split(" ").length;
  const windows: { text: string; start: number; end: number }[] = [];
  for (const n of [qLen - 1, qLen, qLen + 1]) {
    if (n < 1) continue;
    for (let i = 0; i + n <= words.length; i++) {
      const start = words[i].start;
      const end = words[i + n - 1].end;
      windows.push({ text: R.norm.slice(start, end), start, end });
    }
  }
  if (!windows.length) return { status: "not_found" };
  const fuse = new Fuse(windows, {
    keys: ["text"],
    includeScore: true,
    threshold: 0.25,
    ignoreLocation: true,
    ignoreFieldNorm: true,
  });
  const best = fuse
    .search(q)
    .sort(
      (a, b) =>
        (a.score ?? 1) - (b.score ?? 1) ||
        Math.abs(a.item.text.length - q.length) - Math.abs(b.item.text.length - q.length)
    )[0];
  if (best && (best.score ?? 1) <= 0.25) {
    return { status: "fuzzy", span: toSpan(R, best.item.start, best.item.end) };
  }
  return { status: "not_found" };
}

export function overlaps(a?: [number, number], b?: [number, number]): boolean {
  return !!a && !!b && a[0] < b[1] && b[0] < a[1];
}

export function overlapRatio(a: [number, number], b: [number, number]): number {
  const inter = Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
  if (inter <= 0) return 0;
  return inter / Math.min(a[1] - a[0], b[1] - b[0]);
}

export function contains(outer: [number, number], inner: [number, number]): boolean {
  return outer[0] <= inner[0] && inner[1] <= outer[1];
}
