import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { ProjectDoc } from "@/lib/portal/types";
import { PROJECT_TYPE_LABEL } from "@/lib/core/types";

/**
 * Builds the quote and agreement PDF. Only standard PDF fonts are used, so the
 * rupee sign is written as "Rs." and any character outside Latin-1 becomes "?".
 */

const A4: [number, number] = [595.28, 841.89];
const M = 54;
const INK = rgb(0.11, 0.106, 0.098);
const MUTED = rgb(0.4, 0.39, 0.36);
const LINE = rgb(0.85, 0.82, 0.75);
const ACCENT = rgb(0.96, 0.773, 0.094);

const ALLOWED = new Set("‘’“”–—…•€™".split(""));
export function pdfSafe(s: string): string {
  return s
    .replace(/₹\s?/g, "Rs. ")
    .replace(/[‐-―]/g, "-")
    .replace(/ | /g, " ")
    .split("")
    .map((c) => (c.charCodeAt(0) <= 0xff || ALLOWED.has(c) ? c : c === "\n" ? c : "?"))
    .join("");
}

const rs = (n: number) => `Rs. ${n.toLocaleString("en-IN")}`;
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const when = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

class Writer {
  page: PDFPage;
  y: number;
  constructor(private doc: PDFDocument, private font: PDFFont, private bold: PDFFont, private watermark: boolean) {
    this.page = this.newPage();
    this.y = A4[1] - M;
  }
  private newPage() {
    const p = this.doc.addPage(A4);
    if (this.watermark) {
      p.drawText("DEMONSTRATION DOCUMENT", { x: 90, y: 420, size: 40, font: this.bold, color: rgb(0.93, 0.9, 0.84), rotate: degrees(30) });
    }
    return p;
  }
  need(h: number) {
    if (this.y - h < M + 20) {
      this.page = this.newPage();
      this.y = A4[1] - M;
    }
  }
  space(h: number) {
    this.y -= h;
  }
  wrap(text: string, size: number, width: number, font = this.font): string[] {
    const out: string[] = [];
    for (const para of pdfSafe(text).split("\n")) {
      let line = "";
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(next, size) > width && line) {
          out.push(line);
          line = word;
        } else line = next;
      }
      out.push(line);
    }
    return out;
  }
  text(text: string, o: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; x?: number; width?: number; gap?: number } = {}) {
    const size = o.size ?? 10.5;
    const font = o.bold ? this.bold : this.font;
    const x = o.x ?? M;
    for (const line of this.wrap(text, size, o.width ?? A4[0] - M - x, font)) {
      this.need(size + 4);
      this.page.drawText(line, { x, y: this.y - size, size, font, color: o.color ?? INK });
      this.y -= size + 4;
    }
    this.y -= o.gap ?? 0;
  }
  heading(t: string) {
    this.need(34);
    this.y -= 10;
    this.page.drawRectangle({ x: M, y: this.y - 14, width: 4, height: 14, color: ACCENT });
    this.page.drawText(pdfSafe(t), { x: M + 12, y: this.y - 12, size: 13, font: this.bold, color: INK });
    this.y -= 26;
  }
  rule() {
    this.need(8);
    this.page.drawLine({ start: { x: M, y: this.y }, end: { x: A4[0] - M, y: this.y }, thickness: 0.6, color: LINE });
    this.y -= 8;
  }
  row(cols: { t: string; x: number; w: number; right?: boolean; bold?: boolean }[], size = 10) {
    const lines = cols.map((c) => this.wrap(c.t, size, c.w, c.bold ? this.bold : this.font));
    const n = Math.max(...lines.map((l) => l.length));
    this.need(n * (size + 3) + 6);
    cols.forEach((c, i) => {
      const f = c.bold ? this.bold : this.font;
      lines[i].forEach((ln, k) => {
        const w = f.widthOfTextAtSize(ln, size);
        this.page.drawText(ln, { x: c.right ? c.x + c.w - w : c.x, y: this.y - size - k * (size + 3), size, font: f, color: INK });
      });
    });
    this.y -= n * (size + 3) + 4;
  }
}

export async function buildAgreementPdf(p: ProjectDoc): Promise<Uint8Array> {
  const q = p.quote;
  if (!q) throw new Error("No quote");
  const version = p.versions.find((v) => v.version === q.baseVersion);
  const doc = await PDFDocument.create();
  doc.setTitle(pdfSafe(`Agreement: ${p.name}`));
  doc.setCreator("BriefReady");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const w = new Writer(doc, font, bold, !!p.ns);

  w.text("Project agreement", { size: 24, bold: true, gap: 2 });
  w.text(`${p.name} · Quote ${q.revision} · based on approved brief version ${q.baseVersion}`, { size: 10, color: MUTED, gap: 6 });
  if (p.ns) w.text("This is a demonstration document created in a demo account. It is not a real agreement.", { size: 10, bold: true, color: rgb(0.6, 0.3, 0), gap: 6 });
  w.rule();

  w.heading("Parties");
  w.text(`Freelancer: ${p.freelancerName ?? "Not assigned"}`);
  w.text(`Client: ${p.clientName ?? "Not assigned"}${p.clientEmail ? ` (${p.clientEmail})` : ""}`);

  w.heading("Project");
  w.text(`Type: ${PROJECT_TYPE_LABEL[p.type]}`);
  if (p.deadline) w.text(`Client's target date: ${day(p.deadline)}`);
  if (p.description) w.text(p.description.length > 700 ? `${p.description.slice(0, 700)}…` : p.description, { color: MUTED });

  w.heading("What is included");
  const scope = (version?.points ?? []).filter((pt) => pt.label === "confirmed" && !["budget", "timeline"].includes(pt.category));
  if (scope.length) for (const pt of scope) w.text(`•  ${pt.title}${pt.quote ? `  (“${pt.quote}”)` : ""}`, { x: M + 6, size: 10 });
  else w.text("See the approved brief.");
  if (q.exclusions.length) {
    w.space(4);
    w.text("Not included until the client clarifies:", { bold: true, size: 10 });
    for (const e of q.exclusions) w.text(`•  ${e}`, { x: M + 6, size: 10, color: MUTED });
  }

  w.heading("Price");
  w.row([{ t: "Work", x: M, w: 330, bold: true }, { t: "Hours", x: M + 340, w: 60, right: true, bold: true }, { t: "Amount", x: M + 410, w: 80, right: true, bold: true }]);
  w.rule();
  for (const l of q.lines) w.row([{ t: l.text, x: M, w: 330 }, { t: String(l.hours), x: M + 340, w: 60, right: true }, { t: rs(Math.round(l.hours * q.rate)), x: M + 410, w: 80, right: true }]);
  w.rule();
  w.row([{ t: "Fixed price", x: M, w: 330, bold: true }, { t: String(q.hours), x: M + 340, w: 60, right: true, bold: true }, { t: rs(q.total), x: M + 410, w: 80, right: true, bold: true }], 11);
  w.text(`Worked out at ${rs(q.rate)} an hour. The fixed price is what is payable, rounded to the nearest Rs. 50. Valid until ${day(q.validUntil)}.`, { size: 9, color: MUTED });

  w.heading("Payment milestones");
  w.row([{ t: "Milestone", x: M, w: 300, bold: true }, { t: "Due", x: M + 305, w: 90, bold: true }, { t: "%", x: M + 395, w: 30, right: true, bold: true }, { t: "Amount", x: M + 430, w: 60, right: true, bold: true }]);
  w.rule();
  for (const m of q.milestones) {
    w.row([{ t: m.title, x: M, w: 300, bold: true }, { t: day(m.due), x: M + 305, w: 90 }, { t: `${m.percent}%`, x: M + 395, w: 30, right: true }, { t: rs(m.amount), x: M + 430, w: 60, right: true }]);
    if (m.description) w.text(m.description, { x: M + 8, size: 9, color: MUTED, width: 285 });
  }

  const approved = (p.changeRequests ?? []).filter((c) => c.status === "approved");
  if (approved.length) {
    w.heading("Approved changes");
    for (const c of approved) {
      w.text(`Change ${c.number}: ${rs(c.cost)}, about ${c.days} working day${c.days === 1 ? "" : "s"} extra. Approved ${c.decidedAt ? when(c.decidedAt) : ""} by ${c.decidedBy ?? "the client"}.`, { bold: true, size: 10 });
      for (const it of c.items.filter((i) => i.kind === "new" || i.kind === "changed")) w.text(`•  ${it.title}${it.was ? ` (was ${it.was})` : ""}`, { x: M + 6, size: 10 });
    }
    w.space(2);
    w.text(`Total with approved changes: ${rs(q.total + approved.reduce((n, c) => n + c.cost, 0))}`, { bold: true });
  }

  w.heading("Terms");
  q.terms.forEach((t, i) => w.text(`${i + 1}.  ${t}`, { size: 10, x: M, gap: 2 }));

  w.heading("Acceptance");
  w.text(`Prepared by ${p.freelancerName ?? "the freelancer"}${q.sentAt ? ` on ${when(q.sentAt)}` : ""}.`);
  if (q.status === "accepted" && q.signedName) {
    w.text(`Accepted by ${q.signedName}${q.decidedAt ? ` on ${when(q.decidedAt)}` : ""} by typing their name in BriefReady.`, { bold: true });
  } else {
    w.space(14);
    w.need(40);
    w.page.drawLine({ start: { x: M, y: w.y }, end: { x: M + 220, y: w.y }, thickness: 0.7, color: INK });
    w.page.drawLine({ start: { x: M + 280, y: w.y }, end: { x: M + 400, y: w.y }, thickness: 0.7, color: INK });
    w.y -= 12;
    w.page.drawText("Client signature", { x: M, y: w.y, size: 9, font, color: MUTED });
    w.page.drawText("Date", { x: M + 280, y: w.y, size: 9, font, color: MUTED });
    w.y -= 8;
  }
  return doc.save();
}
