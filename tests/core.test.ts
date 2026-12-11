import { describe, expect, it } from "vitest";
import { locateQuote } from "@/lib/core/quote";
import { runRules } from "@/lib/core/rules";
import { buildReview, validateAiPoint } from "@/lib/core/pipeline";
import { buildBriefHtml, rankQuestions } from "@/lib/core/brief";
import { docToMarkdown } from "@/lib/core/export";
import { VAGUE_TERMS } from "@/lib/core/vague";
import { maskContacts } from "@/lib/core/mask";
import { SAMPLES } from "@/lib/samples";

const BAKERY = SAMPLES[0].text;
const NOW = new Date("2026-12-11T10:00:00Z");

describe("quote check (safety gate)", () => {
  it("finds exact quotes despite case, spacing and curly quotes", () => {
    const m = locateQuote(BAKERY, "We’ll   SEND photos");
    expect(m.status).toBe("found");
    expect(BAKERY.slice(...m.span!)).toBe("We'll send photos");
  });
  it("accepts a small typo as fuzzy", () => {
    expect(locateQuote(BAKERY, "have a contact from").status).toBe("fuzzy");
  });
  it("rejects invented quotes", () => {
    expect(locateQuote(BAKERY, "five pages with a blog").status).toBe("not_found");
  });
  it("never lets an unverified AI point stay Confirmed", () => {
    const p = validateAiPoint(
      { label: "confirmed", category: "feature", title: "Blog", quote: "add a blog section" },
      BAKERY
    );
    expect(p.label).toBe("unclear");
    expect(p.needsReview).toBe(true);
  });
});

describe("rule engine", () => {
  const pts = runRules(BAKERY, "website", NOW);
  const titles = pts.map((p) => `${p.label}:${p.title}`);
  it("extracts the bakery example from the plan", () => {
    expect(titles).toContain("confirmed:Website for a bakery");
    expect(titles).toContain("confirmed:Menu section");
    expect(titles).toContain("confirmed:Contact form");
    expect(titles).toContain("confirmed:Client provides photos");
    expect(titles).toContain("unclear:Visual style");
    expect(titles).toContain("unclear:Deadline");
    expect(titles).toContain("unclear:Budget");
  });
  it("every rule quote is an exact slice of the request", () => {
    for (const p of pts) expect(BAKERY.slice(...p.span!)).toBe(p.quote);
  });
  it("has 60+ vague terms", () => {
    expect(VAGUE_TERMS.length).toBeGreaterThanOrEqual(60);
  });
  it("confirms a stated budget with currency and a full date", () => {
    const store = runRules(SAMPLES[2].text, "website", NOW);
    expect(store.some((p) => p.label === "confirmed" && p.category === "budget")).toBe(true);
    expect(store.some((p) => p.label === "confirmed" && p.category === "timeline")).toBe(true);
  });
  it("marks hedged features as unclear", () => {
    const fit = runRules(SAMPLES[1].text, "mobile_app", NOW);
    const pay = fit.find((p) => p.title === "Online payments");
    expect(pay?.label).toBe("unclear");
  });
});

describe("AI merge", () => {
  it("keeps verified AI points, de-duplicates rule twins, flags invented quotes", () => {
    const review = buildReview(
      BAKERY,
      "website",
      {
        projectTitle: "Bakery website",
        points: [
          { label: "confirmed", category: "feature", title: "Menu", quote: "show our menu" },
          { label: "unclear", category: "timeline", title: "Deadline", quote: "quickly", note: "no date", question: "When?" },
          { label: "confirmed", category: "feature", title: "Online ordering", quote: "customers can order online" },
        ],
      },
      undefined,
      NOW
    );
    const menu = review.points.filter((p) => p.span && BAKERY.slice(...p.span) === "show our menu");
    expect(menu).toHaveLength(1);
    expect(menu[0].source).toBe("ai");
    const invented = review.points.find((p) => p.title === "Online ordering")!;
    expect(invented.label).toBe("unclear");
    expect(invented.needsReview).toBe(true);
    expect(review.projectTitle).toBe("Bakery website");
    expect(review.aiUsed).toBe(true);
  });
});

describe("review, brief and questions", () => {
  const review = buildReview(BAKERY, "website", undefined, undefined, NOW);
  it("adds Missing points from the checklist only", () => {
    const missing = review.points.filter((p) => p.label === "missing").map((p) => p.title);
    expect(missing).toContain("Pages and sections");
    expect(missing).toContain("Domain and hosting");
    expect(missing).not.toContain("Budget");
  });
  it("ranks 5 to 7 questions, deadline first", () => {
    const qs = rankQuestions(review.points, "website");
    expect(qs.length).toBeGreaterThanOrEqual(5);
    expect(qs.length).toBeLessThanOrEqual(7);
    expect(qs[0].text.toLowerCase()).toContain("date");
  });
  it("builds the brief from confirmed points and quotes the request", () => {
    const html = buildBriefHtml(review, NOW);
    expect(html).toContain("Original request");
    expect(html).toContain("To be confirmed");
    expect(html).toContain('data-type="taskItem"');
    expect(html).not.toContain("Visual style:</strong> modern");
  });
});

describe("exports and privacy", () => {
  it("serialises a task list to markdown", () => {
    const md = docToMarkdown({
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Deliverables" }] },
        {
          type: "taskList",
          content: [
            { type: "taskItem", attrs: { checked: false }, content: [{ type: "paragraph", content: [{ type: "text", text: "Menu" }] }] },
          ],
        },
      ],
    });
    expect(md).toBe("## Deliverables\n\n- [ ] Menu\n");
  });
  it("masks emails and phone numbers", () => {
    const r = maskContacts("Mail me at a.b@shop.in or call +91 98765 43210, budget 15000");
    expect(r.text).toContain("[email]");
    expect(r.text).toContain("[phone]");
    expect(r.text).toContain("15000");
  });
});
