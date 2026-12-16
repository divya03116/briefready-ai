/**
 * Every read and write of project data goes through this file, and every function here checks
 * who is asking. The API routes and server pages never touch the store directly.
 */
import { z } from "zod";
import type { PMNode } from "@/lib/core/export";
import type { Point, Review } from "@/lib/core/types";
import { uid } from "@/lib/core/types";
import { locateQuote } from "@/lib/core/quote";
import { compareToBrief, draftSummary, totalsFor } from "@/lib/core/scope";
import { buildQuote, DEFAULT_TERMS, percentTotal, recalc } from "@/lib/core/pricing";
import { DEFAULT_RATE } from "@/lib/core/estimate";
import { reviewToDoc } from "@/lib/portal/briefDoc";
import {
  latestVersion,
  type ActivityDoc,
  type ChangeRequestDoc,
  type FileMeta,
  type InboxItem,
  type ProjectDoc,
  type ProjectsPayload,
  type QuestionDoc,
} from "@/lib/portal/types";
import type { UserDoc } from "./auth";
import { HttpError } from "./http";
import { getStore } from "./store";
import { randomToken, sha256hex } from "./token";

/* ---------- scope & permissions ---------- */

/** Demo users only ever see demo data from their own namespace. Real users never see demo data. */
export const inScope = (user: UserDoc, doc: { ns?: string }) => (user.demo ? !!user.ns && doc.ns === user.ns : !doc.ns);

export function canView(user: UserDoc, p: ProjectDoc): boolean {
  if (!inScope(user, p)) return false;
  return user.role === "client" ? p.clientId === user.id : p.freelancerId === user.id;
}

const isInbox = (user: UserDoc, p: ProjectDoc) =>
  user.role === "freelancer" && inScope(user, p) && !p.freelancerId && !!p.clientId && p.status === "requested";

/** What each side is allowed to see. The client never gets the freelancer's working draft, analysis or unsent questions. */
export function viewFor(user: UserDoc, p: ProjectDoc): ProjectDoc {
  if (user.role === "freelancer") return p;
  const { draft: _draft, review: _review, ...rest } = p;
  void _draft;
  void _review;
  // Drafts of change requests and quotes stay with the freelancer until they are sent.
  const quote = p.quote && p.quote.status !== "draft" ? p.quote : undefined;
  return {
    ...rest,
    quote,
    changeRequests: (p.changeRequests ?? []).filter((c) => c.status !== "draft"),
    questions: p.questions.filter((q) => q.status !== "draft"),
  };
}

const toInbox = (p: ProjectDoc): InboxItem => ({
  id: p.id,
  name: p.name,
  type: p.type,
  description: p.description,
  deadline: p.deadline,
  budget: p.budget,
  clientName: p.clientName,
  createdAt: p.createdAt,
});

export async function listFor(user: UserDoc): Promise<ProjectsPayload> {
  const all = await getStore().list<ProjectDoc>("projects");
  const projects = all.filter((p) => canView(user, p)).sort((a, b) => b.updatedAt - a.updatedAt).map((p) => viewFor(user, p));
  const inbox = all.filter((p) => isInbox(user, p)).sort((a, b) => b.createdAt - a.createdAt).map(toInbox);
  return { projects, inbox };
}

async function load(id: string): Promise<ProjectDoc | null> {
  return getStore().get<ProjectDoc>("projects", id);
}

export async function getFor(user: UserDoc, id: string): Promise<ProjectDoc> {
  const p = await load(id);
  // Same answer for "missing" and "not yours", so ids can't be probed.
  if (!p || !canView(user, p)) throw new HttpError(404, "Project not found.");
  return viewFor(user, p);
}

async function save(p: ProjectDoc) {
  p.updatedAt = Date.now();
  await getStore().put("projects", p.id, p);
}

function log(p: ProjectDoc, user: Pick<UserDoc, "name" | "role">, text: string) {
  const entry: ActivityDoc = { id: uid("a"), at: Date.now(), actorName: user.name, role: user.role, text };
  p.activity = [entry, ...p.activity].slice(0, 80);
}

/* ---------- input schemas ---------- */

const text = (max: number, min = 1) => z.string().trim().min(min).max(max);
const PointSchema = z.object({
  id: z.string().max(60),
  label: z.enum(["confirmed", "unclear", "missing"]),
  category: z.enum(["project", "deliverable", "feature", "content", "timeline", "budget", "style", "platform", "role", "other"]),
  title: text(200),
  quote: z.string().max(600).optional(),
  span: z.tuple([z.number(), z.number()]).optional(),
  note: z.string().max(400).optional(),
  question: z.string().max(400).optional(),
  weight: z.number().min(0).max(10).optional(),
  source: z.enum(["rules", "ai", "checklist", "user"]),
  quoteStatus: z.enum(["found", "fuzzy", "not_found", "none"]),
  needsReview: z.boolean().optional(),
});
const ReviewSchema = z.object({
  request: z.string().max(8000),
  projectType: z.enum(["website", "mobile_app", "general"]),
  points: z.array(PointSchema).max(80),
  projectTitle: z.string().max(160).optional(),
  aiUsed: z.boolean(),
  aiModel: z.string().max(80).optional(),
  aiError: z.string().max(400).optional(),
});

const NODE_TYPES = new Set(["doc", "paragraph", "heading", "bulletList", "orderedList", "listItem", "taskList", "taskItem", "blockquote", "hardBreak", "text"]);
const MARKS = new Set(["bold", "italic", "strike", "code", "highlight"]);

/** Editor documents are rebuilt from an allow-list, so stored briefs can only contain known, harmless nodes. */
export function cleanDoc(node: unknown, depth = 0, budget = { n: 0 }): PMNode {
  if (!node || typeof node !== "object" || depth > 12 || ++budget.n > 4000) throw new HttpError(400, "The brief content is not valid.");
  const n = node as PMNode;
  if (!NODE_TYPES.has(n.type)) throw new HttpError(400, "The brief contains content that is not supported.");
  const out: PMNode = { type: n.type };
  if (n.type === "text") {
    out.text = String(n.text ?? "").slice(0, 5000);
    const marks = (n.marks ?? []).filter((m) => MARKS.has(m?.type)).map((m) => ({ type: m.type }));
    if (marks.length) out.marks = marks;
    return out;
  }
  if (n.type === "heading") out.attrs = { level: [1, 2, 3].includes(Number(n.attrs?.level)) ? Number(n.attrs?.level) : 2 };
  if (n.type === "taskItem") out.attrs = { checked: !!n.attrs?.checked };
  if (Array.isArray(n.content)) out.content = n.content.map((c) => cleanDoc(c, depth + 1, budget));
  return out;
}

const DeadlineField = z.string().trim().max(40).optional();
const ProjectType = z.enum(["website", "mobile_app", "general"]);

export const CreateSchema = z.object({
  name: text(120, 2),
  type: ProjectType,
  description: text(6000, 10),
  deadline: DeadlineField,
  budget: z.string().trim().max(60).optional(),
  clientEmail: z.string().trim().email().max(160).optional().or(z.literal("")),
  review: ReviewSchema.optional(),
});

export const ActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_meta"),
    name: text(120, 2).optional(),
    description: text(6000, 10).optional(),
    deadline: DeadlineField,
    budget: z.string().trim().max(60).optional(),
    type: ProjectType.optional(),
    status: z.enum(["drafting", "in_progress", "completed"]).optional(),
  }),
  z.object({ action: z.literal("save_analysis"), review: ReviewSchema }),
  z.object({ action: z.literal("save_draft"), title: text(160), doc: z.unknown() }),
  z.object({ action: z.literal("submit_brief"), note: z.string().trim().max(500).optional() }),
  z.object({
    action: z.literal("deliverable"),
    op: z.enum(["add", "update", "delete", "toggle"]),
    id: z.string().max(60).optional(),
    text: text(240).optional(),
  }),
  z.object({
    action: z.literal("question"),
    op: z.enum(["add", "edit", "send", "send_all", "delete", "resolve", "reopen", "add_many"]),
    id: z.string().max(60).optional(),
    text: text(500).optional(),
    requirement: z.string().trim().max(160).optional(),
    items: z.array(z.object({ text: text(500), requirement: z.string().trim().max(160).optional() })).max(20).optional(),
  }),
  z.object({ action: z.literal("create_invite"), email: z.string().trim().email().max(160).optional().or(z.literal("")) }),
  z.object({ action: z.literal("claim") }),
  z.object({ action: z.literal("answer"), id: z.string().max(60), answer: text(2000) }),
  z.object({ action: z.literal("comment"), target: text(160), text: text(1000) }),
  z.object({ action: z.literal("request_changes"), version: z.number().int().positive(), note: text(1000, 3) }),
  z.object({ action: z.literal("approve"), version: z.number().int().positive() }),
  z.object({ action: z.literal("change_create"), message: text(6000, 5), review: ReviewSchema, rate: z.number().min(0).max(1_000_000).optional() }),
  z.object({
    action: z.literal("change_update"),
    id: z.string().max(60),
    summary: text(2000).optional(),
    rate: z.number().min(1).max(1_000_000).optional(),
    items: z.array(z.object({ id: z.string().max(60), hours: z.number().min(0).max(2000).optional(), remove: z.boolean().optional() })).max(60).optional(),
  }),
  z.object({ action: z.literal("change_send"), id: z.string().max(60) }),
  z.object({ action: z.literal("change_delete"), id: z.string().max(60) }),
  z.object({ action: z.literal("change_decide"), id: z.string().max(60), decision: z.enum(["approve", "decline"]), note: z.string().trim().max(1000).optional() }),
  z.object({ action: z.literal("quote_create"), rate: z.number().min(1).max(1_000_000).optional() }),
  z.object({
    action: z.literal("quote_update"),
    rate: z.number().min(1).max(1_000_000).optional(),
    lines: z.array(z.object({ id: z.string().max(60).optional(), text: text(200), hours: z.number().min(0).max(5000) })).min(1).max(40).optional(),
    milestones: z
      .array(z.object({ id: z.string().max(60).optional(), title: text(80), description: z.string().trim().max(300), percent: z.number().min(1).max(100), due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }))
      .min(1)
      .max(8)
      .optional(),
    validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    terms: z.array(text(300)).max(12).optional(),
  }),
  z.object({ action: z.literal("quote_send") }),
  z.object({ action: z.literal("quote_withdraw") }),
  z.object({ action: z.literal("quote_decide"), decision: z.enum(["accept", "decline"]), name: z.string().trim().max(80).optional(), note: z.string().trim().max(1000).optional() }),
]);
export type Action = z.infer<typeof ActionSchema>;

const FREELANCER_ONLY = new Set(["update_meta", "save_analysis", "save_draft", "submit_brief", "deliverable", "question", "create_invite", "claim", "change_create", "change_update", "change_send", "change_delete", "quote_create", "quote_update", "quote_send", "quote_withdraw"]);
const CLIENT_ONLY = new Set(["answer", "request_changes", "approve", "change_decide", "quote_decide"]);

/* ---------- create ---------- */

function blank(user: UserDoc, over: Partial<ProjectDoc>): ProjectDoc {
  const now = Date.now();
  return {
    id: uid("prj"),
    ns: user.ns,
    name: "",
    type: "website",
    description: "",
    status: "requested",
    request: "",
    versions: [],
    questions: [],
    deliverables: [],
    comments: [],
    activity: [],
    files: [],
    createdBy: user.id,
    createdAt: now,
    updatedAt: now,
    ...over,
  };
}

export async function createProject(user: UserDoc, input: z.infer<typeof CreateSchema>): Promise<ProjectDoc> {
  const base = {
    name: input.name,
    type: input.type,
    description: input.description,
    deadline: input.deadline || undefined,
    budget: input.budget || undefined,
    request: input.description,
  };
  let p: ProjectDoc;
  if (user.role === "client") {
    p = blank(user, { ...base, status: "requested", clientId: user.id, clientName: user.name, clientEmail: user.email });
    log(p, user, "Sent the project request");
  } else {
    const title = input.review?.projectTitle || input.name;
    p = blank(user, { ...base, status: "drafting", freelancerId: user.id, freelancerName: user.name, clientEmail: input.clientEmail || undefined });
    if (input.review) {
      p.review = { ...(input.review as Review), request: input.description, projectType: input.type };
      p.draft = { title, doc: reviewToDoc(p.review, title), updatedAt: Date.now() };
    }
    log(p, user, input.review ? "Created the project and analysed the request" : "Created the project");
  }
  await save(p);
  return viewFor(user, p);
}

/* ---------- actions ---------- */

export async function applyAction(user: UserDoc, id: string, action: Action): Promise<{ project: ProjectDoc; extra?: Record<string, unknown> }> {
  if (FREELANCER_ONLY.has(action.action) && user.role !== "freelancer") throw new HttpError(403, "Only the freelancer can do that.");
  if (CLIENT_ONLY.has(action.action) && user.role !== "client") throw new HttpError(403, "Only the client can do that.");

  const p = await load(id);
  if (!p) throw new HttpError(404, "Project not found.");

  if (action.action === "claim") {
    if (!isInbox(user, p)) throw new HttpError(404, "Project not found.");
    p.freelancerId = user.id;
    p.freelancerName = user.name;
    p.status = "drafting";
    log(p, user, `${user.name} accepted the request and started the brief`);
    await save(p);
    return { project: viewFor(user, p) };
  }
  if (!canView(user, p)) throw new HttpError(404, "Project not found.");

  let extra: Record<string, unknown> | undefined;
  const now = Date.now();

  switch (action.action) {
    case "update_meta": {
      const { action: _a, ...patch } = action;
      void _a;
      if (patch.status) {
        if ((patch.status === "in_progress" || patch.status === "completed") && p.approvedVersion === undefined)
          throw new HttpError(400, "The client needs to approve a brief before work can start.");
        if (p.status !== patch.status) log(p, user, `Marked the project as ${patch.status.replace("_", " ")}`);
        p.status = patch.status;
      }
      if (patch.name) p.name = patch.name;
      if (patch.description) p.description = patch.description;
      if (patch.deadline !== undefined) p.deadline = patch.deadline || undefined;
      if (patch.budget !== undefined) p.budget = patch.budget || undefined;
      if (patch.type) p.type = patch.type;
      break;
    }
    case "save_analysis": {
      p.review = action.review as Review;
      p.request = action.review.request;
      if (!p.draft?.doc) p.draft = { title: action.review.projectTitle || p.name, doc: reviewToDoc(p.review, action.review.projectTitle || p.name), updatedAt: now };
      log(p, user, "Saved a new analysis of the request");
      break;
    }
    case "save_draft": {
      p.draft = { title: action.title, doc: cleanDoc(action.doc), updatedAt: now };
      // Drafts never touch a version the client has already seen.
      break;
    }
    case "submit_brief": {
      if (!p.clientId) throw new HttpError(400, "Invite the client to this project before sending a brief.");
      if (!p.draft?.doc || !p.review) throw new HttpError(400, "Analyse the request and write the brief first.");
      const prev = latestVersion(p);
      if (prev?.status === "submitted") prev.status = "superseded";
      const version = (prev?.version ?? 0) + 1;
      p.versions.push({
        version,
        title: p.draft.title,
        doc: p.draft.doc,
        points: structuredClone(p.review.points),
        request: p.review.request,
        projectType: p.review.projectType,
        status: "submitted",
        createdAt: now,
        submittedBy: user.name,
        changeNote: action.note || undefined,
      });
      p.status = "awaiting_client";
      log(p, user, `Sent brief version ${version} to the client for review`);
      break;
    }
    case "deliverable": {
      if (action.op === "add") {
        if (!action.text) throw new HttpError(400, "Write the deliverable first.");
        p.deliverables.push({ id: uid("d"), text: action.text, done: false, createdAt: now });
        log(p, user, `Added deliverable “${action.text}”`);
      } else {
        const d = p.deliverables.find((x) => x.id === action.id);
        if (!d) throw new HttpError(404, "That deliverable no longer exists.");
        if (action.op === "delete") {
          p.deliverables = p.deliverables.filter((x) => x !== d);
          log(p, user, `Removed deliverable “${d.text}”`);
        } else if (action.op === "update") {
          if (!action.text) throw new HttpError(400, "Write the deliverable first.");
          d.text = action.text;
        } else {
          d.done = !d.done;
          d.doneAt = d.done ? now : undefined;
          log(p, user, `${d.done ? "Completed" : "Reopened"} “${d.text}”`);
        }
      }
      break;
    }
    case "question": {
      const find = () => {
        const q = p.questions.find((x) => x.id === action.id);
        if (!q) throw new HttpError(404, "That question no longer exists.");
        return q;
      };
      const needClient = () => {
        if (!p.clientId) throw new HttpError(400, "Invite the client to this project before sending questions.");
      };
      if (action.op === "add") {
        if (!action.text) throw new HttpError(400, "Write the question first.");
        p.questions.push({ id: uid("q"), text: action.text, requirement: action.requirement, status: "draft", createdAt: now });
      } else if (action.op === "add_many") {
        const existing = new Set(p.questions.map((q) => q.text.toLowerCase()));
        for (const it of action.items ?? []) {
          if (existing.has(it.text.toLowerCase())) continue;
          p.questions.push({ id: uid("q"), text: it.text, requirement: it.requirement, status: "draft", createdAt: now });
        }
      } else if (action.op === "edit") {
        const q = find();
        if (q.status === "answered" || q.status === "resolved") throw new HttpError(400, "This question already has an answer. Reopen or add a new one instead.");
        if (!action.text) throw new HttpError(400, "Write the question first.");
        q.text = action.text;
        q.editedAt = now;
      } else if (action.op === "send") {
        needClient();
        const q = find();
        if (q.status === "draft") {
          q.status = "sent";
          q.sentAt = now;
          log(p, user, "Sent a question to the client");
        }
      } else if (action.op === "send_all") {
        needClient();
        let n = 0;
        for (const q of p.questions) if (q.status === "draft" && q.text.trim()) ((q.status = "sent"), (q.sentAt = now), n++);
        if (!n) throw new HttpError(400, "There are no draft questions to send.");
        log(p, user, `Sent ${n} question${n === 1 ? "" : "s"} to the client`);
      } else if (action.op === "delete") {
        const q = find();
        if (q.status !== "draft") throw new HttpError(400, "Only draft questions can be deleted. Resolve it instead.");
        p.questions = p.questions.filter((x) => x !== q);
      } else if (action.op === "resolve") {
        const q = find();
        if (q.status !== "answered") throw new HttpError(400, "Wait for the client's answer before resolving.");
        q.status = "resolved";
        q.resolvedAt = now;
        log(p, user, "Resolved a client question");
      } else if (action.op === "reopen") {
        const q = find();
        if (q.status !== "resolved") throw new HttpError(400, "Only resolved questions can be reopened.");
        q.status = "answered";
        q.resolvedAt = undefined;
      }
      break;
    }
    case "create_invite": {
      if (p.clientId) throw new HttpError(400, "A client is already connected to this project.");
      const token = randomToken();
      await getStore().put("invites", await sha256hex(token), {
        projectId: p.id,
        ns: p.ns,
        email: action.email || undefined,
        createdBy: user.id,
        expires: now + 14 * 864e5,
      });
      if (action.email) p.clientEmail = action.email;
      log(p, user, "Created an invitation link for the client");
      extra = { invitePath: `/invite/${token}` };
      break;
    }
    case "answer": {
      const q = p.questions.find((x) => x.id === action.id);
      if (!q || q.status === "draft") throw new HttpError(404, "That question was not found.");
      if (q.status === "resolved") throw new HttpError(400, "This question is resolved and can no longer be edited.");
      const edited = q.status === "answered";
      q.answer = action.answer;
      q.status = "answered";
      q.answeredAt = now;
      log(p, user, edited ? "Updated an answer" : "Answered a question");
      break;
    }
    case "comment": {
      const v = latestVersion(p);
      if (user.role === "client" && !v) throw new HttpError(400, "There is no brief to comment on yet.");
      p.comments.push({ id: uid("c"), authorId: user.id, authorName: user.name, role: user.role, target: action.target, text: action.text, version: v?.version ?? 0, createdAt: now });
      log(p, user, `Commented on “${action.target}”`);
      break;
    }
    case "request_changes":
    case "approve": {
      const v = p.versions.find((x) => x.version === action.version);
      const latest = latestVersion(p);
      if (!v || v !== latest) throw new HttpError(409, "A newer version of the brief is available. Please review it first.");
      if (v.status !== "submitted") throw new HttpError(409, "This version has already been answered.");
      v.decidedAt = now;
      v.decidedBy = user.name;
      if (action.action === "approve") {
        v.status = "approved";
        p.approvedVersion = v.version;
        p.status = "approved";
        log(p, user, `Approved brief version ${v.version}`);
      } else {
        v.status = "changes_requested";
        v.changeNote = action.note;
        p.status = "changes_requested";
        log(p, user, `Asked for changes to brief version ${v.version}`);
      }
      break;
    }
    case "change_create": {
      const v = p.versions.find((x) => x.version === p.approvedVersion);
      if (!v) throw new HttpError(409, "The client has not approved a brief yet. Change requests are compared against the approved brief.");
      // The safety gate again: a point whose quote is not in the client's message is dropped.
      const points = (action.review.points as Point[]).filter((pt) => pt.label === "missing" || (pt.quote && locateQuote(action.message, pt.quote).status !== "not_found"));
      const cmp = compareToBrief(v.points, points);
      const rate = action.rate && action.rate > 0 ? action.rate : p.quote?.rate ?? DEFAULT_RATE;
      const totals = totalsFor(cmp.items, rate);
      const list = (p.changeRequests ??= []);
      const cr: ChangeRequestDoc = {
        id: uid("cr"),
        number: list.reduce((n, c) => Math.max(n, c.number), 0) + 1,
        message: action.message,
        baseVersion: v.version,
        items: cmp.items,
        rate,
        ...totals,
        summary: draftSummary({ items: cmp.items, rate, baseVersion: v.version, client: p.clientName?.split(" ")[0] }),
        status: "draft",
        createdAt: now,
      };
      list.push(cr);
      extra = { changeId: cr.id };
      log(p, user, `Compared a new client message with brief version ${v.version} (change request ${cr.number})`);
      break;
    }
    case "change_update":
    case "change_send":
    case "change_delete": {
      const cr = (p.changeRequests ?? []).find((c) => c.id === action.id);
      if (!cr) throw new HttpError(404, "That change request no longer exists.");
      if (cr.status !== "draft") throw new HttpError(409, "This change request has already been sent.");
      if (action.action === "change_delete") {
        p.changeRequests = (p.changeRequests ?? []).filter((c) => c !== cr);
        log(p, user, `Deleted change request ${cr.number}`);
        break;
      }
      if (action.action === "change_update") {
        if (action.rate) cr.rate = action.rate;
        for (const edit of action.items ?? []) {
          const it = cr.items.find((x) => x.id === edit.id);
          if (!it) continue;
          if (edit.remove) cr.items = cr.items.filter((x) => x !== it);
          else if (edit.hours !== undefined && (it.kind === "new" || it.kind === "changed")) it.hours = edit.hours;
        }
        if (action.summary) cr.summary = action.summary;
        Object.assign(cr, totalsFor(cr.items, cr.rate));
        break;
      }
      if (!p.clientId) throw new HttpError(400, "Invite the client to this project before sending a change request.");
      if (cr.hours <= 0 && !cr.items.some((i) => i.kind === "changed")) throw new HttpError(400, "There is no extra work in this request. Nothing needs the client's approval.");
      cr.status = "sent";
      cr.sentAt = now;
      log(p, user, `Sent change request ${cr.number} to the client (₹${cr.cost.toLocaleString("en-IN")}, about ${cr.days} working day${cr.days === 1 ? "" : "s"})`);
      break;
    }
    case "change_decide": {
      const cr = (p.changeRequests ?? []).find((c) => c.id === action.id);
      if (!cr || cr.status === "draft") throw new HttpError(404, "That change request no longer exists.");
      if (cr.status !== "sent") throw new HttpError(409, "This change request has already been answered.");
      cr.status = action.decision === "approve" ? "approved" : "declined";
      cr.decidedAt = now;
      cr.decidedBy = user.name;
      if (action.decision === "decline") cr.declineNote = action.note || undefined;
      if (action.decision === "approve") {
        // Approved extra work joins the checklist. The approved brief itself is never edited.
        for (const it of cr.items.filter((i) => i.kind === "new" || i.kind === "changed")) {
          p.deliverables.push({ id: uid("d"), text: `Change ${cr.number}: ${it.title}`, done: false, createdAt: now });
        }
      }
      log(p, user, `${action.decision === "approve" ? "Approved" : "Declined"} change request ${cr.number}`);
      break;
    }
    case "quote_create": {
      const v = p.versions.find((x) => x.version === p.approvedVersion);
      if (!v) throw new HttpError(409, "The client has not approved a brief yet. A quote is built from the approved brief.");
      if (p.quote && (p.quote.status === "sent" || p.quote.status === "accepted")) throw new HttpError(409, p.quote.status === "accepted" ? "This quote has been accepted." : "Withdraw the sent quote before building a new one.");
      const q = buildQuote({ points: v.points, projectType: v.projectType, baseVersion: v.version, rate: action.rate ?? p.quote?.rate, deadline: p.deadline, now });
      q.revision = (p.quote?.revision ?? 0) + 1;
      p.quote = q;
      log(p, user, `Built a quote from brief version ${v.version}`);
      break;
    }
    case "quote_update": {
      const q = p.quote;
      if (!q) throw new HttpError(404, "There is no quote yet.");
      if (q.status === "sent" || q.status === "accepted") throw new HttpError(409, "A sent quote cannot be edited. Withdraw it first.");
      if (action.rate) q.rate = action.rate;
      if (action.lines) q.lines = action.lines.map((l) => ({ id: l.id && q.lines.some((x) => x.id === l.id) ? l.id : uid("ql"), text: l.text, hours: l.hours }));
      if (action.milestones) {
        if (percentTotal(action.milestones) !== 100) throw new HttpError(400, "The milestone percentages must add up to 100.");
        q.milestones = action.milestones.map((m) => ({ id: m.id && q.milestones.some((x) => x.id === m.id) ? m.id : uid("ms"), title: m.title, description: m.description, percent: m.percent, amount: 0, due: m.due }));
        if (!action.terms) q.terms = q.terms.map((t) => (/^Payment is due/.test(t) ? DEFAULT_TERMS(q.baseVersion, q.milestones.map((m) => m.percent))[3] : t));
      }
      if (action.validUntil) q.validUntil = action.validUntil;
      if (action.terms) q.terms = action.terms;
      p.quote = { ...recalc(q), updatedAt: now };
      break;
    }
    case "quote_send": {
      const q = p.quote;
      if (!q) throw new HttpError(404, "There is no quote yet.");
      if (q.status === "sent" || q.status === "accepted") throw new HttpError(409, "This quote has already been sent.");
      if (!p.clientId) throw new HttpError(400, "Invite the client to this project before sending a quote.");
      if (q.total <= 0) throw new HttpError(400, "The quote total is zero. Add the hours first.");
      if (percentTotal(q.milestones) !== 100) throw new HttpError(400, "The milestone percentages must add up to 100.");
      q.status = "sent";
      q.sentAt = now;
      q.decidedAt = undefined;
      q.declineNote = undefined;
      log(p, user, `Sent quote ${q.revision} to the client (₹${q.total.toLocaleString("en-IN")})`);
      break;
    }
    case "quote_withdraw": {
      const q = p.quote;
      if (!q || q.status !== "sent") throw new HttpError(409, "Only a sent quote can be withdrawn.");
      q.status = "draft";
      q.sentAt = undefined;
      log(p, user, `Withdrew quote ${q.revision} to edit it`);
      break;
    }
    case "quote_decide": {
      const q = p.quote;
      if (!q || q.status === "draft") throw new HttpError(404, "There is no quote to answer.");
      if (q.status !== "sent") throw new HttpError(409, "This quote has already been answered.");
      if (action.decision === "accept") {
        if (q.validUntil < new Date(now).toISOString().slice(0, 10)) throw new HttpError(409, "This quote has expired. Ask the freelancer for a new one.");
        if (!action.name || action.name.length < 3) throw new HttpError(400, "Type your full name to accept the quote.");
        q.status = "accepted";
        q.signedName = action.name;
        if (p.status === "approved") p.status = "in_progress";
      } else {
        q.status = "declined";
        q.declineNote = action.note || undefined;
      }
      q.decidedAt = now;
      q.decidedBy = user.name;
      log(p, user, `${action.decision === "accept" ? "Accepted" : "Declined"} quote ${q.revision}`);
      break;
    }
  }
  await save(p);
  return { project: viewFor(user, p), extra };
}

/* ---------- invitations ---------- */

interface InviteDoc {
  projectId: string;
  ns?: string;
  email?: string;
  createdBy: string;
  expires: number;
}

export async function previewInvite(token: string) {
  const inv = await getStore().get<InviteDoc>("invites", await sha256hex(token));
  if (!inv || inv.expires < Date.now()) return null;
  const p = await load(inv.projectId);
  if (!p || p.clientId) return null;
  return { projectName: p.name, freelancerName: p.freelancerName ?? "A freelancer", demo: !!p.ns, ns: p.ns };
}

export async function acceptInvite(user: UserDoc, token: string): Promise<ProjectDoc> {
  if (user.role !== "client") throw new HttpError(403, "Invitations can only be accepted with a client account.");
  const key = await sha256hex(token);
  const inv = await getStore().get<InviteDoc>("invites", key);
  if (!inv || inv.expires < Date.now()) throw new HttpError(404, "This invitation is invalid or has expired.");
  if (!inScope(user, inv)) throw new HttpError(404, "This invitation is invalid or has expired.");
  const p = await load(inv.projectId);
  if (!p) throw new HttpError(404, "This invitation is invalid or has expired.");
  if (p.clientId && p.clientId !== user.id) throw new HttpError(409, "This project already has a client.");
  p.clientId = user.id;
  p.clientName = user.name;
  p.clientEmail = user.email;
  log(p, user, `${user.name} joined the project`);
  await save(p);
  await getStore().del("invites", key);
  return viewFor(user, p);
}

/* ---------- files ---------- */

export const FILE_LIMIT = 300 * 1024;
export const FILE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  txt: "text/plain; charset=utf-8",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export async function addFile(user: UserDoc, projectId: string, name: string, dataB64: string): Promise<FileMeta> {
  const p = await load(projectId);
  if (!p || !canView(user, p)) throw new HttpError(404, "Project not found.");
  const safe = name.replace(/[^\w.\- ]+/g, "_").slice(0, 80) || "file";
  const ext = safe.split(".").pop()?.toLowerCase() ?? "";
  if (!FILE_TYPES[ext]) throw new HttpError(400, "That file type is not supported. Use PDF, PNG, JPG, WEBP, TXT, DOC or DOCX.");
  const size = Math.floor((dataB64.length * 3) / 4);
  if (size > FILE_LIMIT) throw new HttpError(413, "Files can be up to 300 KB.");
  if (p.files.length >= 12) throw new HttpError(400, "A project can have up to 12 files.");
  const meta: FileMeta = { id: uid("f"), name: safe, type: FILE_TYPES[ext], size, uploadedBy: user.id, uploaderName: user.name, uploadedAt: Date.now() };
  await getStore().put("files", meta.id, { ...meta, projectId, ns: p.ns, data: dataB64 });
  p.files.push(meta);
  log(p, user, `Attached ${safe}`);
  await save(p);
  return meta;
}

export async function readFile(user: UserDoc, id: string) {
  const f = await getStore().get<FileMeta & { projectId: string; ns?: string; data: string }>("files", id);
  const p = f ? await load(f.projectId) : null;
  if (!f || !p || !canView(user, p)) throw new HttpError(404, "File not found.");
  return { name: f.name, type: f.type, bytes: Buffer.from(f.data, "base64") };
}

export type { QuestionDoc, Point };
