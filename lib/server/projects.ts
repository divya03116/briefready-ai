/**
 * Every read and write of project data goes through this file, and every function here checks
 * who is asking. The API routes and server pages never touch the store directly.
 */
import { z } from "zod";
import type { PMNode } from "@/lib/core/export";
import type { Point, Review } from "@/lib/core/types";
import { uid } from "@/lib/core/types";
import { reviewToDoc } from "@/lib/portal/briefDoc";
import {
  latestVersion,
  type ActivityDoc,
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
  return { ...rest, questions: p.questions.filter((q) => q.status !== "draft") };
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
]);
export type Action = z.infer<typeof ActionSchema>;

const FREELANCER_ONLY = new Set(["update_meta", "save_analysis", "save_draft", "submit_brief", "deliverable", "question", "create_invite", "claim"]);
const CLIENT_ONLY = new Set(["answer", "request_changes", "approve"]);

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
