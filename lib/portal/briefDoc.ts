import type { PMNode } from "@/lib/core/export";
import type { Category, Point, Review } from "@/lib/core/types";
import { PROJECT_TYPE_LABEL, TBC } from "@/lib/core/types";

/** Build the brief as an editor document (no HTML involved). Mirrors buildBriefHtml: Confirmed points only. */
const t = (text: string, marks?: string[]): PMNode => ({ type: "text", text, ...(marks ? { marks: marks.map((type) => ({ type })) } : {}) });
const p = (...c: PMNode[]): PMNode => ({ type: "paragraph", content: c.length ? c : undefined });
const h = (level: number, text: string): PMNode => ({ type: "heading", attrs: { level }, content: [t(text)] });
const li = (...c: PMNode[]): PMNode => ({ type: "listItem", content: [p(...c)] });
const tbc = () => t(TBC, ["highlight"]);

const confirmed = (pts: Point[], ...cats: Category[]) => pts.filter((x) => x.label === "confirmed" && cats.includes(x.category));

export function reviewToDoc(review: Review, title: string, now = new Date()): PMNode {
  const P = review.points;
  const date = now.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const line = (label: string, pts: Point[]): PMNode =>
    p(t(`${label}: `, ["bold"]), pts.length ? t(pts.map((x) => x.title).join("; ")) : tbc());
  const confirmedAll = P.filter((x) => x.label === "confirmed");
  const deliverables = confirmed(P, "deliverable", "feature");
  const open = P.filter((x) => x.label !== "confirmed");
  const project = confirmed(P, "project");

  const content: PMNode[] = [
    h(1, title),
    p(t("Draft: requires client confirmation", ["highlight"]), t(` · Project type: ${PROJECT_TYPE_LABEL[review.projectType]} · Prepared ${date}`)),
    h(2, "Original request"),
    { type: "blockquote", content: [p(t(review.request))] },
    h(2, "Project summary"),
    p(t((project.length ? project.map((x) => x.title).join("; ") + ". " : "") + `This brief includes only requirements the client has stated explicitly. All other items are marked as ${TBC.toLowerCase()}.`)),
    h(2, "Confirmed requirements"),
    confirmedAll.length
      ? { type: "bulletList", content: confirmedAll.map((x) => li(t(x.title, ["bold"]), ...(x.quote ? [t(` — “${x.quote}”`)] : []))) }
      : p(tbc()),
    h(2, "Deliverables checklist"),
    deliverables.length
      ? { type: "taskList", content: deliverables.map((x) => ({ type: "taskItem", attrs: { checked: false }, content: [p(t(x.title))] })) }
      : p(tbc()),
    h(2, "Scope details"),
    line("Timeline", confirmed(P, "timeline")),
    line("Budget", confirmed(P, "budget")),
    line("Content and roles", confirmed(P, "content", "role")),
    line("Platform and technology", confirmed(P, "platform")),
    line("Visual style", confirmed(P, "style")),
    h(2, TBC),
    open.length
      ? {
          type: "bulletList",
          content: open.map((x) =>
            li(t(x.title, ["bold"]), t(` — ${x.label === "missing" ? "not addressed in the request" : x.note ?? "unclear wording"}`))
          ),
        }
      : p(t("No open items. All checklist items have been confirmed.")),
  ];
  return { type: "doc", content };
}

/** Plain text of a doc, for search and previews. */
export function docPlain(node: PMNode | undefined): string {
  if (!node) return "";
  if (node.text) return node.text;
  return (node.content ?? []).map(docPlain).join(node.type === "doc" || node.type === "bulletList" ? "\n" : " ");
}
