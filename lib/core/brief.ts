import type { Category, Point, ProjectType, Question, Review } from "./types";
import { PROJECT_TYPE_LABEL, TBC, uid } from "./types";
import { CHECKLISTS } from "./checklists";
import { DEFAULT_WEIGHT } from "./pipeline";

/**
 * Step 06: code (not the AI) writes the brief, from Confirmed points only.
 * Everything else reads "To be confirmed".
 */

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const tbc = `<mark>${TBC}</mark>`;

function confirmed(points: Point[], ...cats: Category[]) {
  return points.filter((p) => p.label === "confirmed" && cats.includes(p.category));
}

export function briefTitle(review: Review): string {
  if (review.projectTitle) return review.projectTitle;
  const project = confirmed(review.points, "project")[0];
  if (project) return project.title;
  return `${PROJECT_TYPE_LABEL[review.projectType]} project`;
}

/** Ranked 5-7 questions: by how much each one blocks the work. */
export function rankQuestions(points: Point[], type: ProjectType, max = 7, min = 5): Question[] {
  const seenText = new Set<string>();
  const seenTopic = new Set<string>();
  const out: Question[] = [];
  const candidates = points
    .filter((p) => p.label !== "confirmed" && p.question)
    .map((p) => ({
      text: p.question!,
      weight: p.weight ?? DEFAULT_WEIGHT[p.category],
      topic: p.label === "missing" ? `m:${p.title}` : `${p.category}:${p.title}`,
    }))
    .sort((a, b) => b.weight - a.weight);

  for (const c of candidates) {
    const key = c.text.toLowerCase().replace(/\W+/g, " ").trim();
    if (seenText.has(key) || seenTopic.has(c.topic)) continue;
    seenText.add(key);
    seenTopic.add(c.topic);
    out.push({ id: uid("q"), text: c.text, weight: c.weight });
    if (out.length >= max) break;
  }

  if (out.length < min) {
    const confirmedCats = new Set(points.filter((p) => p.label === "confirmed").map((p) => p.category));
    for (const item of [...CHECKLISTS[type]].sort((a, b) => b.weight - a.weight)) {
      if (out.length >= min) break;
      if (item.categories.some((c) => confirmedCats.has(c))) continue;
      const key = item.question.toLowerCase().replace(/\W+/g, " ").trim();
      if (seenText.has(key)) continue;
      seenText.add(key);
      out.push({ id: uid("q"), text: item.question, weight: item.weight - 1 });
    }
  }
  return out;
}

function line(label: string, pts: Point[]): string {
  const value = pts.length ? pts.map((p) => esc(p.title)).join("; ") : tbc;
  return `<p><strong>${label}:</strong> ${value}</p>`;
}

/** HTML document for the Tiptap editor. */
export function buildBriefHtml(review: Review, now = new Date()): string {
  const P = review.points;
  const title = briefTitle(review);
  const date = now.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const requestHtml = esc(review.request).replace(/\n/g, "<br>");

  const confirmedAll = P.filter((p) => p.label === "confirmed");
  const deliverables = confirmed(P, "deliverable", "feature");
  const open = P.filter((p) => p.label !== "confirmed");

  const parts: string[] = [];
  parts.push(`<h1>${esc(title)}</h1>`);
  parts.push(
    `<p><mark>Draft: requires client confirmation</mark> · Project type: ${PROJECT_TYPE_LABEL[review.projectType]} · Prepared ${date}</p>`
  );

  parts.push(`<h2>Original request</h2>`);
  parts.push(`<blockquote><p>${requestHtml}</p></blockquote>`);

  parts.push(`<h2>Project summary</h2>`);
  const project = confirmed(P, "project");
  parts.push(
    `<p>${project.length ? esc(project.map((p) => p.title).join("; ")) + "." : tbc} ` +
      `This brief includes only requirements the client has stated explicitly. All other items are marked as ${TBC.toLowerCase()}.</p>`
  );

  parts.push(`<h2>Confirmed requirements</h2>`);
  if (confirmedAll.length) {
    parts.push(
      `<ul>${confirmedAll
        .map((p) => `<li><p><strong>${esc(p.title)}</strong>${p.quote ? ` — “${esc(p.quote)}”` : ""}</p></li>`)
        .join("")}</ul>`
    );
  } else {
    parts.push(`<p>${tbc}</p>`);
  }

  parts.push(`<h2>Deliverables checklist</h2>`);
  if (deliverables.length) {
    parts.push(
      `<ul data-type="taskList">${deliverables
        .map((p) => `<li data-type="taskItem" data-checked="false"><p>${esc(p.title)}</p></li>`)
        .join("")}</ul>`
    );
  } else {
    parts.push(`<p>${tbc}</p>`);
  }

  parts.push(`<h2>Scope details</h2>`);
  parts.push(line("Timeline", confirmed(P, "timeline")));
  parts.push(line("Budget", confirmed(P, "budget")));
  parts.push(line("Content and roles", confirmed(P, "content", "role")));
  parts.push(line("Platform and technology", confirmed(P, "platform")));
  parts.push(line("Visual style", confirmed(P, "style")));

  parts.push(`<h2>${TBC}</h2>`);
  if (open.length) {
    parts.push(
      `<ul>${open
        .map((p) => {
          const why = p.label === "missing" ? "not addressed in the request" : p.note ?? "unclear wording";
          return `<li><p><strong>${esc(p.title)}</strong> — ${esc(why)}</p></li>`;
        })
        .join("")}</ul>`
    );
  } else {
    parts.push(`<p>No open items. All checklist items have been confirmed.</p>`);
  }
  return parts.join("");
}
