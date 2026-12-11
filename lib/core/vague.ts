import type { Category } from "./types";

/**
 * Vague-term list (F5). Each entry: a regex pattern, the topic it affects,
 * why it is vague, the question to ask, and how much it blocks the work.
 * "{term}" in a question is replaced with the client's own words.
 */
export interface VagueTerm {
  pattern: string;
  topic: string;
  category: Category;
  reason: string;
  question: string;
  weight: number;
  /** Hedge words ("maybe") make the whole clause uncertain. */
  hedge?: boolean;
}

const style = (pattern: string): VagueTerm => ({
  pattern,
  topic: "Visual style",
  category: "style",
  reason: "no style reference",
  question: "When you say “{term}”, can you share 2–3 designs or sites you like?",
  weight: 6,
});

const time = (pattern: string): VagueTerm => ({
  pattern,
  topic: "Deadline",
  category: "timeline",
  reason: "no date given",
  question: "By what exact date do you need it delivered?",
  weight: 10,
});

const budget = (pattern: string): VagueTerm => ({
  pattern,
  topic: "Budget",
  category: "budget",
  reason: "no amount given",
  question: "What budget range do you have in mind (amount and currency)?",
  weight: 8,
});

const scope = (pattern: string, topic = "Scope", weight = 7): VagueTerm => ({
  pattern,
  topic,
  category: "other",
  reason: "open to interpretation",
  question: "What exactly do you mean by “{term}”? Could you give an example?",
  weight,
});

const quality = (pattern: string, topic: string): VagueTerm => ({
  pattern,
  topic,
  category: "other",
  reason: "no measurable target",
  question: "What would “{term}” look like for you? Is there a specific target?",
  weight: 4.5,
});

const hedge = (pattern: string): VagueTerm => ({
  pattern,
  topic: "Optional or required?",
  category: "other",
  reason: "hedged wording",
  question: "Is “{term}” required in the first version, or optional?",
  weight: 6.5,
  hedge: true,
});

export const VAGUE_TERMS: VagueTerm[] = [
  // Visual style (22)
  style("modern"),
  style("sleek"),
  style("stylish"),
  style("trendy"),
  style("attractive"),
  style("beautiful"),
  style("nice[- ]looking|nice"),
  style("cool"),
  style("clean"),
  style("elegant"),
  style("premium"),
  style("classy"),
  style("minimal(?:istic)?"),
  style("creative"),
  style("unique"),
  style("eye[- ]catching"),
  style("professional(?:[- ]looking)?"),
  style("fancy"),
  style("catchy"),
  style("aesthetic"),
  style("vibrant"),
  style("good[- ]looking|look(?:s)? good"),
  // Timeline (13)
  time("quickly"),
  time("quick"),
  time("fast"),
  time("asap|a\\.s\\.a\\.p\\.?"),
  time("as soon as possible"),
  time("urgent(?:ly)?"),
  time("soon"),
  time("right away"),
  time("immediately"),
  time("at the earliest"),
  time("(?:in )?a few days"),
  time("no rush"),
  time("whenever"),
  time("jaldi|jldi|jaldi se"),
  // Budget (11)
  budget("cheap"),
  budget("affordable"),
  budget("low[- ]budget"),
  budget("low[- ]cost"),
  budget("reasonable(?: price| cost| rate)?"),
  budget("budget[- ]friendly"),
  budget("flexible budget|budget is flexible"),
  budget("negotiable"),
  budget("not (?:too|very) expensive"),
  budget("economical"),
  budget("minimal cost"),
  // Scope and features (15)
  scope("simple"),
  scope("basic"),
  scope("fully functional"),
  scope("complete"),
  scope("all (?:the )?features", "Feature list", 8.5),
  scope("everything", "Feature list", 8.5),
  scope("etc\\.?", "Feature list", 8),
  scope("and so on", "Feature list", 8),
  scope("and more", "Feature list", 8),
  scope("something like|similar to", "Reference", 7.5),
  scope("like (?:amazon|flipkart|zomato|swiggy|uber|ola|instagram|airbnb|netflix|myntra|whatsapp|facebook)", "Reference", 8),
  scope("a few pages|some pages|few pages", "Pages", 9),
  scope("lots of|a lot of", "Quantity", 6),
  scope("multiple", "Quantity", 6),
  scope("dynamic|interactive", "Behaviour", 6),
  // Quality words (14)
  quality("user[- ]friendly", "Usability"),
  quality("easy to use", "Usability"),
  quality("intuitive", "Usability"),
  quality("smooth", "Performance"),
  quality("fast[- ]loading", "Performance"),
  quality("scalable", "Scalability"),
  quality("secure", "Security"),
  quality("robust", "Reliability"),
  quality("seo[- ](?:friendly|optimi[sz]ed)", "SEO"),
  quality("high[- ]quality", "Quality"),
  quality("world[- ]class|top[- ]notch", "Quality"),
  quality("advanced|powerful", "Capability"),
  quality("engaging", "Engagement"),
  quality("easy to (?:update|manage|edit)", "Content updates"),
  // Hedges (10)
  hedge("maybe"),
  hedge("if possible"),
  hedge("probably"),
  hedge("possibly"),
  hedge("perhaps"),
  hedge("might"),
  hedge("would be nice"),
  hedge("nice to have"),
  hedge("optional(?:ly)?"),
  hedge("kind of|sort of"),
];
