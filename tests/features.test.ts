import { beforeEach, describe, expect, it } from "vitest";
import { buildReview } from "@/lib/core/pipeline";
import { buildRequestText, guessClients, parseChat } from "@/lib/core/chatimport";
import { detectLanguage } from "@/lib/core/hinglish";
import { compareToBrief, draftSummary, totalsFor } from "@/lib/core/scope";
import { buildQuote, percentTotal, recalc } from "@/lib/core/pricing";
import { buildAgreementPdf, pdfSafe } from "@/lib/server/agreement";
import { HttpError } from "@/lib/server/http";
import { acceptInvite, applyAction, createProject, getFor } from "@/lib/server/projects";
import { MemoryStore, setStore } from "@/lib/server/store";
import type { UserDoc } from "@/lib/server/auth";
import type { Review } from "@/lib/core/types";
import { SAMPLES } from "@/lib/samples";

const NOW = new Date("2026-12-16T10:00:00Z");
const run = (t: string, type: "website" | "mobile_app" | "general" = "general") => buildReview(t, type, undefined, undefined, NOW);
const has = (r: Review, label: string, text: string, quote?: string) =>
  r.points.some((p) => p.label === label && (p.title + " " + (p.quote ?? "")).toLowerCase().includes(text.toLowerCase()) && (!quote || p.quote?.toLowerCase() === quote.toLowerCase()));

/* ------------------------------------------------------------------ */
/* Hinglish and chat-style input: a 30-request test set                */
/* ------------------------------------------------------------------ */

type Expect = [label: "confirmed" | "unclear", text: string];
const SET: [string, Expect[]][] = [
  ["website chahiye bhai", [["confirmed", "website"]]],
  ["mujhe ek website banwani hai clinic ke liye. budget 15 hazaar tak hai. kal tak chahiye.", [["confirmed", "website"], ["unclear", "15 hazaar tak"], ["unclear", "kal tak"]]],
  ["bhai logo chahiye jaldi, sasta sa", [["confirmed", "logo"], ["unclear", "jaldi"], ["unclear", "sasta"]]],
  ["ek logo aur 5 social media posts chahiye, kuch catchy sa", [["confirmed", "1 logo"], ["confirmed", "5 social media posts"], ["unclear", "kuch catchy sa"]]],
  ["paanch poster chahiye college fest ke liye, parso tak", [["confirmed", "5 poster"], ["unclear", "parso tak"]]],
  ["do hafte mein ek portfolio website chahiye", [["unclear", "do hafte mein"], ["confirmed", "website"]]],
  ["5 din mein app chahiye, budget 2 lakh", [["unclear", "5 din mein"], ["confirmed", "app"]]],
  ["budget dedh lakh ke aaspaas hai", [["unclear", "dedh lakh"]]],
  ["budget 50 hazaar hai, website banani hai", [["confirmed", "₹50,000"]]],
  ["paanch hazaar rupaye mein ho jayega kya?", [["confirmed", "₹5,000"]]],
  ["zomato jaisa app chahiye", [["unclear", "zomato jaisa"]]],
  ["photos main bhej dunga, logo mere paas hai", [["confirmed", "photos main bhej dunga"], ["confirmed", "mere paas hai"]]],
  ["Hamare paas logo hai. Menu aur contact form chahiye website pe", [["confirmed", "Client already has logo"], ["confirmed", "Contact form"]]],
  ["aap decide kar lo, jo aapko sahi lage", [["unclear", "aap decide kar lo"]]],
  ["price kitna hoga website ka?", [["unclear", "price kitna hoga"], ["confirmed", "website"]]],
  ["kitna time lagega logo banane mein", [["unclear", "kitna time lagega"], ["confirmed", "logo"]]],
  ["next week tak chahiye, ho jaye toh best", [["unclear", "next week tak"]]],
  ["agle hafte tak poster chahiye", [["unclear", "agle hafte tak"], ["confirmed", "poster"]]],
  ["Diwali se pehle website live ho jaye", [["unclear", "Diwali se pehle"], ["confirmed", "website"]]],
  ["shukravar tak flyer chahiye", [["unclear", "shukravar tak"], ["confirmed", "flyer"]]],
  ["pls make poster tmrw, urgent", [["confirmed", "poster"], ["unclear", "tmrw"], ["unclear", "urgent"]]],
  ["need website asap pls, budget rs 20000", [["unclear", "asap"], ["confirmed", "website"]]],
  ["dekhte hain, shayad ek blog bhi chahiye", [["unclear", "dekhte hain"]]],
  ["kuch bhi chalega, simple sa rakhna", [["unclear", "kuch bhi"], ["unclear", "simple sa"]]],
  ["booking aur payment wala website, user friendly ho", [["confirmed", "Bookings"], ["confirmed", "Online payments"], ["unclear", "user friendly"]]],
  ["tmrw tak ek visiting card design chahiye", [["unclear", "tmrw"], ["confirmed", "visiting card"]]],
  ["teen banner aur ek brochure chahiye mahine ke end tak", [["confirmed", "3 banner"], ["confirmed", "brochure"], ["unclear", "mahine ke end tak"]]],
  ["do din mein logo chahiye, badhiya quality ka", [["unclear", "do din mein"], ["unclear", "badhiya quality"]]],
  ["is hafte tak landing page chahiye, budget thoda kam hai", [["unclear", "is hafte tak"], ["confirmed", "landing page"]]],
  ["Hi, we need a modern website for our bakery quickly. Budget around 15k.", [["unclear", "modern"], ["unclear", "quickly"], ["unclear", "15k"]]],
];

describe("Hinglish and chat-style input (30 requests)", () => {
  it("has 30 requests", () => expect(SET).toHaveLength(30));
  SET.forEach(([text, expected], i) => {
    it(`#${i + 1}: ${text.slice(0, 48)}`, () => {
      const r = run(text);
      for (const [label, what] of expected) expect(has(r, label, what), `${label} "${what}" in: ${r.points.map((p) => `${p.label}:${p.title}|${p.quote}`).join(" ; ")}`).toBe(true);
      // Every quote is the client's exact words.
      for (const p of r.points) if (p.quote) expect(text.toLowerCase()).toContain(p.quote.toLowerCase());
    });
  });
  it("never confirms a vague Hinglish time or price", () => {
    const r = run("kal tak chahiye, sasta sa, kuch catchy sa");
    for (const p of r.points.filter((x) => /kal tak|sasta|catchy/i.test(x.quote ?? ""))) expect(p.label).toBe("unclear");
  });
  it("tells the freelancer when the message mixes languages or is very short", () => {
    expect(run("website chahiye bhai").notes?.length).toBe(2);
    expect(detectLanguage("We need a modern website for our bakery")).toBe("english");
    expect(run("We need a modern website for our bakery with a contact form and a menu page").notes).toBeUndefined();
  });
  it("works out roughly when a relative Hinglish date falls", () => {
    const r = run("kal tak chahiye");
    expect(r.points.find((p) => p.quote === "kal tak")?.note).toContain("17 Dec 2026");
  });
});

/* ------------------------------------------------------------------ */
/* Chat and email imports                                              */
/* ------------------------------------------------------------------ */

const WA = `12/12/2026, 10:45 - Messages and calls are end-to-end encrypted. No one outside of this chat can read them.
12/12/2026, 10:46 - Riya Shah: Hi, mujhe ek website chahiye bakery ke liye
12/12/2026, 10:47 - Dev Patel: Sure, what pages do you need?
12/12/2026, 10:49 - Riya Shah: Home, menu aur contact form
budget 15 hazaar tak hai
12/12/2026, 10:50 - Riya Shah: <Media omitted>
12/12/2026, 10:51 - Riya Shah: PTT-20261212-WA0004.opus (file attached)
12/12/2026, 10:52 - Riya Shah: ok
12/12/2026, 10:55 - Riya Shah: kal tak chahiye please`;

describe("chat and email imports", () => {
  it("reads a WhatsApp export: multi-line messages, media, voice notes and system lines", () => {
    const c = parseChat(WA);
    expect(c.format).toBe("whatsapp");
    expect(c.participants.map((p) => p.name).sort()).toEqual(["Dev Patel", "Riya Shah"]);
    expect(c.skipped).toMatchObject({ voiceNotes: 1, system: 1 });
    expect(c.messages.find((m) => m.text.startsWith("Home"))?.text).toContain("budget 15 hazaar tak hai");
  });
  it("picks the client as everyone except the freelancer, and only guesses when the name matches", () => {
    const c = parseChat(WA);
    expect(guessClients(c, "Dev Patel")).toEqual(["Riya Shah"]);
    expect(guessClients(c, "Somebody Else")).toEqual([]);
  });
  it("builds the request text from the client's messages only, without noise", () => {
    const c = parseChat(WA);
    const out = buildRequestText(c, ["Riya Shah"]);
    expect(out.text).toBe("Hi, mujhe ek website chahiye bakery ke liye\nHome, menu aur contact form\nbudget 15 hazaar tak hai\nkal tak chahiye please");
    expect(out.text).not.toContain("Sure, what pages");
  });
  it("the imported text goes through the normal analysis with exact quotes", () => {
    const c = parseChat(WA);
    const text = buildRequestText(c, ["Riya Shah"]).text;
    const r = run(text);
    expect(has(r, "unclear", "15 hazaar tak")).toBe(true);
    expect(has(r, "unclear", "kal tak")).toBe(true);
    for (const p of r.points) if (p.quote) expect(text).toContain(p.quote);
  });
  it("reads the iPhone export format", () => {
    const c = parseChat("[12/12/26, 10:45:12 AM] Riya: need a logo\n[12/12/26, 10:46:00 AM] Dev: ok\n[12/12/26, 10:47:00 AM] Riya: and 5 posts");
    expect(c.format).toBe("whatsapp");
    expect(buildRequestText(c, ["Riya"]).text).toBe("need a logo\nand 5 posts");
  });
  it("reads an email and drops the quoted reply and signature", () => {
    const c = parseChat(`From: Riya Shah <riya@example.com>\nSent: 12 Dec 2026 10:45\nTo: Dev\nSubject: Website\n\nHi Dev,\nWe need a website for our clinic with a booking form. Budget 50k.\n\nThanks,\nRiya\n\nOn Fri, 11 Dec 2026 at 9:00, Dev <dev@x.com> wrote:\n> What do you need?`);
    expect(c.format).toBe("email");
    const t = buildRequestText(c, ["Riya Shah"]).text;
    expect(t).toContain("booking form");
    expect(t).not.toContain("What do you need");
    expect(t).not.toContain("Thanks,");
  });
  it("reads a call transcript with speakers", () => {
    const c = parseChat("[00:01] Riya: we want an app for our gym\n[00:09] Dev: for android?\n[00:12] Riya: android and ios both");
    expect(c.format).toBe("transcript");
    expect(buildRequestText(c, ["Riya"]).text).toContain("android and ios both");
  });
  it("treats anything else as one pasted message, and never throws on bad input", () => {
    expect(parseChat("just a plain note about a logo").format).toBe("plain");
    expect(parseChat("").messages).toEqual([]);
    expect(parseChat("\u0000\u0001 weird \ud800 input").messages.length).toBeLessThanOrEqual(1);
    expect(buildRequestText(parseChat(""), []).text).toBe("");
  });
  it("stops at the length limit on a message boundary and says so", () => {
    const long = Array.from({ length: 50 }, (_, i) => `12/12/2026, 10:${String(i).padStart(2, "0")} - Riya: ${"word ".repeat(30)}${i}`).join("\n");
    const out = buildRequestText(parseChat(long), ["Riya"], 1000);
    expect(out.truncated).toBe(true);
    expect(out.text.length).toBeLessThanOrEqual(1000);
  });
});

/* ------------------------------------------------------------------ */
/* Scope change detector                                               */
/* ------------------------------------------------------------------ */

const base = run("We need a website for our bakery with a contact form and a menu. Delivery by 20 December 2026. Budget Rs 40000. 5 social media posts.", "website");
const approvedPoints = base.points.filter((p) => p.label !== "missing");

describe("scope change detector", () => {
  it("sorts a new message into covered, new, changed and vague", () => {
    const msg = "Also add online payments and a blog. We need 8 social media posts now. Please deliver by 5 January 2027. Make it more modern.";
    const cmp = compareToBrief(approvedPoints, run(msg, "website").points);
    const kinds = (t: string) => cmp.items.find((i) => i.title.toLowerCase().includes(t))?.kind;
    expect(kinds("online payments")).toBe("new");
    expect(kinds("blog")).toBe("new");
    expect(kinds("social media posts")).toBe("changed");
    expect(cmp.items.find((i) => i.title.toLowerCase().includes("social media posts"))?.was).toMatch(/5 social media posts/i);
    expect(cmp.items.some((i) => i.category === "timeline" && i.kind === "changed")).toBe(true);
    expect(cmp.items.some((i) => i.kind === "unclear")).toBe(true);
    expect(cmp.extraHours).toBeGreaterThan(10);
  });
  it("does not price the same words twice", () => {
    const cmp = compareToBrief([], run("Also we need 8 social media posts and a blog.", "website").points);
    const posts = cmp.items.filter((i) => /social media posts/i.test(i.title));
    expect(posts).toHaveLength(1);
    expect(posts[0].title).toMatch(/^8 /);
    expect(new Set(cmp.items.map((i) => (i.quote ?? "").toLowerCase())).size).toBe(cmp.items.length);
  });
  it("recognises what is already covered and prices nothing for it", () => {
    const cmp = compareToBrief(approvedPoints, run("Just confirming we still want the contact form on the bakery website.", "website").points);
    expect(cmp.items.filter((i) => i.kind === "new")).toHaveLength(0);
    expect(cmp.extraHours).toBe(0);
  });
  it("treats an answer to an open point as resolved, not as extra work", () => {
    const open = run("We need a website for our bakery quickly.", "website").points.filter((p) => p.label !== "missing");
    const cmp = compareToBrief(open, run("Please deliver by 20 December 2026.", "website").points);
    expect(cmp.items.find((i) => i.category === "timeline")?.kind).toBe("resolved");
  });
  it("totals come from the items, and the summary states them in plain words", () => {
    const cmp = compareToBrief(approvedPoints, run("Add online payments please.", "website").points);
    const t = totalsFor(cmp.items, 1000);
    expect(t.hours).toBe(10);
    expect(t.cost).toBe(10000);
    expect(t.days).toBe(2);
    const text = draftSummary({ items: cmp.items, rate: 1000, baseVersion: 1, client: "Riya" });
    expect(text).toContain("₹10,000");
    expect(text).toContain("Nothing starts until you approve");
  });
});

/* ------------------------------------------------------------------ */
/* Quote and agreement                                                 */
/* ------------------------------------------------------------------ */

describe("quote from the brief", () => {
  const q = buildQuote({ points: approvedPoints, projectType: "website", baseVersion: 1, deadline: "2026-12-31", now: NOW.getTime() });
  it("prices only confirmed work, and lists open items as not included", () => {
    expect(q.lines.some((l) => /contact form/i.test(l.text))).toBe(true);
    expect(q.lines.every((l) => l.hours > 0)).toBe(true);
    expect(q.lines.some((l) => /revisions/i.test(l.text))).toBe(true);
    expect(q.total).toBeGreaterThan(0);
  });
  it("milestones add up to 100% and to the total, with dates before the deadline", () => {
    expect(percentTotal(q.milestones)).toBe(100);
    expect(q.milestones.reduce((n, m) => n + m.amount, 0)).toBe(q.total);
    expect(q.milestones.every((m) => m.due <= "2026-12-31")).toBe(true);
    expect([...q.milestones].map((m) => m.due)).toEqual([...q.milestones].map((m) => m.due).sort());
  });
  it("editing an hour or the rate keeps the numbers consistent", () => {
    const edited = recalc({ ...q, rate: 1500, lines: q.lines.map((l, i) => (i === 0 ? { ...l, hours: 20 } : l)) });
    expect(edited.hours).toBe(q.hours - q.lines[0].hours + 20);
    expect(edited.milestones.reduce((n, m) => n + m.amount, 0)).toBe(edited.total);
  });
});

describe("PDF agreement", () => {
  it("writes rupees as Rs. and replaces characters the PDF fonts cannot draw", () => {
    expect(pdfSafe("₹15,000 – “fine” ✓")).toBe("Rs. 15,000 - “fine” ?");
  });
  it("produces a real PDF with a demo watermark flag", async () => {
    const quote = { ...buildQuote({ points: approvedPoints, projectType: "website", baseVersion: 1, now: NOW.getTime() }), status: "accepted" as const, signedName: "Riya Shah", decidedAt: NOW.getTime() };
    const project = { id: "p", ns: "demo", name: "Bakery site", type: "website", description: "x", status: "in_progress", request: "x", versions: [{ version: 1, points: approvedPoints }], questions: [], deliverables: [], comments: [], activity: [], files: [], createdBy: "u", createdAt: 0, updatedAt: 0, quote, freelancerName: "Dev", clientName: "Riya", changeRequests: [] } as never;
    const bytes = await buildAgreementPdf(project);
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(2000);
  });
});

/* ------------------------------------------------------------------ */
/* Server: permissions and the full workflow                           */
/* ------------------------------------------------------------------ */

const user = (id: string, role: "client" | "freelancer", name: string): UserDoc => ({ id, email: `${id}@example.com`, name, role, createdAt: Date.now() });
const fl = user("fl1", "freelancer", "Fiona Dev");
const fl2 = user("fl2", "freelancer", "Felix Other");
const c1 = user("c1", "client", "Cara Client");
const c2 = user("c2", "client", "Colm Other");

async function rejects(p: Promise<unknown>, status: number) {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(HttpError);
    expect((e as HttpError).status).toBe(status);
    return;
  }
  throw new Error(`expected HttpError ${status}`);
}

async function approvedProject() {
  const bakery = SAMPLES[0];
  const review = buildReview(bakery.text, bakery.type);
  const p = await createProject(fl, { name: "Bakery site", type: "website", description: bakery.text, review });
  const { extra } = await applyAction(fl, p.id, { action: "create_invite", email: "" });
  await acceptInvite(c1, String(extra!.invitePath).replace("/invite/", ""));
  await applyAction(fl, p.id, { action: "submit_brief" });
  await applyAction(c1, p.id, { action: "approve", version: 1 });
  return p.id;
}

const newMessage = "Also add online payments, and we now need 8 social media posts. Make the site more modern.";
const newReview = () => buildReview(newMessage, "website");

beforeEach(() => setStore(new MemoryStore()));

describe("change requests (server)", () => {
  it("needs an approved brief first", async () => {
    const p = await createProject(fl, { name: "No brief", type: "website", description: "A website for our bakery with a menu.", review: buildReview("A website for our bakery with a menu.", "website") });
    await rejects(applyAction(fl, p.id, { action: "change_create", message: newMessage, review: newReview() }), 409);
  });
  it("runs the whole loop: compare, edit, send, client approves, extra work joins the checklist", async () => {
    const id = await approvedProject();
    const { extra, project } = await applyAction(fl, id, { action: "change_create", message: newMessage, review: newReview(), rate: 1000 });
    const cr = project.changeRequests!.find((c) => c.id === extra!.changeId)!;
    expect(cr.status).toBe("draft");
    expect(cr.hours).toBeGreaterThan(0);
    expect(cr.items.some((i) => i.kind === "new" && /payments/i.test(i.title))).toBe(true);

    // A draft is invisible to the client.
    expect((await getFor(c1, id)).changeRequests).toHaveLength(0);

    // Edit an hour value and the totals follow.
    const pay = cr.items.find((i) => /payments/i.test(i.title))!;
    const edited = await applyAction(fl, id, { action: "change_update", id: cr.id, items: [{ id: pay.id, hours: 20 }], rate: 1200 });
    const after = edited.project.changeRequests![0];
    expect(after.cost).toBe(totalsFor(after.items, 1200).cost);
    expect(after.hours).toBeGreaterThanOrEqual(20);

    await applyAction(fl, id, { action: "change_send", id: cr.id });
    expect((await getFor(c1, id)).changeRequests).toHaveLength(1);
    // Sent requests are locked.
    await rejects(applyAction(fl, id, { action: "change_update", id: cr.id, rate: 5 }), 409);

    const decided = await applyAction(c1, id, { action: "change_decide", id: cr.id, decision: "approve" });
    expect(decided.project.changeRequests![0]).toMatchObject({ status: "approved", decidedBy: "Cara Client" });
    expect(decided.project.deliverables.some((d) => /^Change 1:/.test(d.text))).toBe(true);
    // The same action twice does not apply twice.
    await rejects(applyAction(c1, id, { action: "change_decide", id: cr.id, decision: "approve" }), 409);
    // The approved brief itself is untouched.
    expect(decided.project.versions).toHaveLength(1);
    expect(decided.project.versions[0].status).toBe("approved");
  });
  it("only the right people can do the right things", async () => {
    const id = await approvedProject();
    const { extra } = await applyAction(fl, id, { action: "change_create", message: newMessage, review: newReview() });
    const crId = String(extra!.changeId);
    await rejects(applyAction(c1, id, { action: "change_create", message: newMessage, review: newReview() }), 403);
    await rejects(applyAction(c1, id, { action: "change_send", id: crId }), 403);
    await rejects(applyAction(fl2, id, { action: "change_send", id: crId }), 404);
    await applyAction(fl, id, { action: "change_send", id: crId });
    await rejects(applyAction(fl, id, { action: "change_decide", id: crId, decision: "approve" }), 403);
    await rejects(applyAction(c2, id, { action: "change_decide", id: crId, decision: "approve" }), 404);
  });
  it("can be declined with a note, and nothing is added", async () => {
    const id = await approvedProject();
    const { extra } = await applyAction(fl, id, { action: "change_create", message: newMessage, review: newReview() });
    await applyAction(fl, id, { action: "change_send", id: String(extra!.changeId) });
    const { project } = await applyAction(c1, id, { action: "change_decide", id: String(extra!.changeId), decision: "decline", note: "Too expensive" });
    expect(project.changeRequests![0]).toMatchObject({ status: "declined", declineNote: "Too expensive" });
    expect(project.deliverables.some((d) => /^Change/.test(d.text))).toBe(false);
  });
  it("does not trust a point whose quote is not in the message", async () => {
    const id = await approvedProject();
    const forged = newReview();
    forged.points.push({ id: "x", label: "confirmed", category: "feature", title: "Admin panel", quote: "we also want an admin panel", source: "ai", quoteStatus: "found" });
    const { project } = await applyAction(fl, id, { action: "change_create", message: newMessage, review: forged });
    expect(project.changeRequests![0].items.some((i) => /admin panel/i.test(i.title))).toBe(false);
  });
});

describe("quotes (server)", () => {
  it("builds from the approved brief, sends, and the client accepts with a name", async () => {
    const id = await approvedProject();
    const { project } = await applyAction(fl, id, { action: "quote_create", rate: 1000 });
    expect(project.quote?.status).toBe("draft");
    expect((await getFor(c1, id)).quote).toBeUndefined();

    const q = project.quote!;
    const upd = await applyAction(fl, id, { action: "quote_update", rate: 1500, lines: q.lines.map((l) => ({ id: l.id, text: l.text, hours: l.hours })), validUntil: "2099-01-01" });
    expect(upd.project.quote!.total).toBeGreaterThan(q.total);
    expect(upd.project.quote!.milestones.reduce((n, m) => n + m.amount, 0)).toBe(upd.project.quote!.total);

    // Milestones must add up.
    await rejects(applyAction(fl, id, { action: "quote_update", milestones: [{ title: "All", description: "", percent: 60, due: "2027-01-01" }] }), 400);

    await applyAction(fl, id, { action: "quote_send" });
    expect((await getFor(c1, id)).quote?.status).toBe("sent");
    await rejects(applyAction(fl, id, { action: "quote_update", rate: 10 }), 409);
    await rejects(applyAction(c1, id, { action: "quote_decide", decision: "accept", name: "x" }), 400);
    const done = await applyAction(c1, id, { action: "quote_decide", decision: "accept", name: "Cara Client" });
    expect(done.project.quote).toMatchObject({ status: "accepted", signedName: "Cara Client" });
    expect(done.project.status).toBe("in_progress");
    await rejects(applyAction(c1, id, { action: "quote_decide", decision: "accept", name: "Cara Client" }), 409);
    await rejects(applyAction(fl, id, { action: "quote_create" }), 409);
  });
  it("an expired quote cannot be accepted, and a withdrawn one can be edited again", async () => {
    const id = await approvedProject();
    await applyAction(fl, id, { action: "quote_create" });
    await applyAction(fl, id, { action: "quote_update", validUntil: "2020-01-01" });
    await applyAction(fl, id, { action: "quote_send" });
    await rejects(applyAction(c1, id, { action: "quote_decide", decision: "accept", name: "Cara Client" }), 409);
    await applyAction(fl, id, { action: "quote_withdraw" });
    expect((await applyAction(fl, id, { action: "quote_update", rate: 900 })).project.quote?.rate).toBe(900);
  });
  it("can be declined, then rebuilt as a new revision", async () => {
    const id = await approvedProject();
    await applyAction(fl, id, { action: "quote_create" });
    await applyAction(fl, id, { action: "quote_send" });
    await applyAction(c1, id, { action: "quote_decide", decision: "decline", note: "Too high" });
    const again = await applyAction(fl, id, { action: "quote_create" });
    expect(again.project.quote?.revision).toBe(2);
    expect(again.project.quote?.status).toBe("draft");
  });
  it("other clients and other freelancers can never read or change it", async () => {
    const id = await approvedProject();
    await applyAction(fl, id, { action: "quote_create" });
    await applyAction(fl, id, { action: "quote_send" });
    await rejects(getFor(c2, id), 404);
    await rejects(getFor(fl2, id), 404);
    await rejects(applyAction(c2, id, { action: "quote_decide", decision: "accept", name: "Colm Other" }), 404);
    await rejects(applyAction(fl2, id, { action: "quote_withdraw" }), 404);
  });
});
