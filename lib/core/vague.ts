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


/** Hinglish and chat-style wording. These go first so a longer phrase ("kuch catchy sa") wins over a shorter English term ("catchy"). */
const custom = (pattern: string, topic: string, category: Category, reason: string, question: string, weight: number): VagueTerm => ({
  pattern, topic, category, reason, question, weight,
});

const HINGLISH_TERMS: VagueTerm[] = [
  // Timeline
  time("jaldi(?: se jaldi| hi)?|jldi|jaldee|jaldii|turant|turat|abhi ke abhi|fatafat|jhatpat|jitn[ai] jaldi ho sake|urgnt"),
  time("koi (?:jaldi|hurry|rush) nahi|aaram se|araam se|jab bhi ho jaye|jab time mile|jab free ho"),
  custom("kab tak ho jayega|kitne din lagenge|kitna time lagega|kitna time lag jayega", "Deadline", "timeline", "asks how long it takes, no date given", "Is there a date you need it by, or should I propose a schedule?", 8),
  // Budget
  budget("sast[ai]|sastha|sasta sa|kam budget|budget kam(?: hai)?|bahut kam|thoda kam|zyada nahi|jyada nahi|zyada paise nahi|pocket[- ]friendly|tight budget|budget tight|budget flexible(?: hai)?"),
  custom("(?:price|rate|cost|charge|kharcha)(?: kya| kitna)?(?: hoga| lagega| padega)|kitne (?:ka|ki) padega|kitna lagega|kitne paise|kitna charge|kitna kharcha", "Price question", "budget", "asks for a price, no budget given", "Do you have a budget in mind? A range helps me propose what fits.", 8),
  quality("(?:badhiya|achhi|acchi|accha|best|top) quality|quality wala", "Quality"),
  // Visual style
  style("kuch (?:aisa|accha|achha|acha|catchy|cool|mast|badhiya|badiya|sundar|alag|different|hatke|unique|stylish|modern|premium|fancy|zabardast|solid)(?: sa| sa hi)?|badhiya|badiya|mast(?: sa)?|jhakaas|zabardast|dhansu|ekdum (?:solid|mast|jhakaas)|sundar(?: sa)?|alag sa|hatke|cool sa|killer look"),
  // Scope and references
  scope("(?:amazon|flipkart|zomato|swiggy|uber|ola|instagram|airbnb|netflix|myntra|whatsapp|facebook|paytm|phonepe|bookmyshow|olx|justdial|nykaa|meesho|youtube|linkedin|canva|notion)\\s+(?:jaisa|jaise|jaisi|type|wala|waala|style|ki tarah)", "Reference", 8),
  scope("jaisa|jaisi|jaise(?! hi)|ki tarah|kuch is tarah|kuch is type", "Reference", 7.5),
  scope("kuch bhi|kuchh bhi|sab kuch|sabkuch|sab kuchh|jo bhi|saar[ei] features|saari features", "Feature list", 8),
  scope("simple sa|basic sa|thoda simple|thoda basic|chhota sa|chota sa|chhoti si|choti si|chhota mota|chota mota", "Scope", 7),
  custom("(?:tum|aap|app|ap)\\s+(?:hi\\s+)?(?:decide|dekh|soch)\\s+(?:kar\\s+)?(?:lo|lena|do|dena|lijiye|lijiyega)|jo (?:tumhe|aapko|apko|tum|aap) (?:sahi|theek|thik|accha|achha) lage|tumhari marzi|aapki marzi|aap par chhod|tum par chhod|apni marzi se|aap hi bata do|tum hi bata do", "Decision left to the builder", "other", "client has not decided", "Which decisions are you leaving to me, and who approves the final choice?", 7),
  // Hedges
  hedge("dekhte hain|dekhenge|dekh lenge|dekh lete hain|shayad|ho sake toh|ho sakta hai toh|agar ho sake|agar possible ho|agar mumkin ho|possible ho toh|chal jayega|baad mein decide|baad me decide|baad mein dekhenge|zaroori nahi|jaruri nahi|ho jaye toh (?:best|accha|achha|badhiya)"),
];

export const VAGUE_TERMS: VagueTerm[] = [
  ...HINGLISH_TERMS,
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
