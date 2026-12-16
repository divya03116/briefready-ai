/** Client-safe types and helpers shared by the server and both portals. */
import type { Point, ProjectType, Review } from "@/lib/core/types";
import type { PMNode } from "@/lib/core/export";
import type { ChangeItem } from "@/lib/core/scope";
import type { QuoteDoc } from "@/lib/core/pricing";

export type { ChangeItem, QuoteDoc };

export type Role = "client" | "freelancer";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  demo: boolean;
  company?: string;
  headline?: string;
}

export type ProjectStatus = "requested" | "drafting" | "awaiting_client" | "changes_requested" | "approved" | "in_progress" | "completed";

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  requested: "Request sent",
  drafting: "Drafting brief",
  awaiting_client: "Awaiting your review",
  changes_requested: "Changes requested",
  approved: "Brief approved",
  in_progress: "In progress",
  completed: "Completed",
};

/** The same status reads differently from each side. */
export function statusLabel(s: ProjectStatus, role: Role): string {
  if (role === "freelancer") {
    if (s === "awaiting_client") return "Waiting for client";
    if (s === "requested") return "New request";
  }
  return STATUS_LABEL[s];
}

export type QuestionStatus = "draft" | "sent" | "answered" | "resolved";

export interface QuestionDoc {
  id: string;
  text: string;
  /** The requirement (point title) this question is about. */
  requirement?: string;
  status: QuestionStatus;
  answer?: string;
  createdAt: number;
  sentAt?: number;
  answeredAt?: number;
  editedAt?: number;
  resolvedAt?: number;
}

export interface DeliverableDoc {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
  doneAt?: number;
}

export interface CommentDoc {
  id: string;
  authorId: string;
  authorName: string;
  role: Role;
  /** Requirement title, or "Whole brief". */
  target: string;
  text: string;
  version: number;
  createdAt: number;
}

export interface BriefVersion {
  version: number;
  title: string;
  doc: PMNode;
  points: Point[];
  request: string;
  projectType: ProjectType;
  status: "submitted" | "approved" | "changes_requested" | "superseded";
  createdAt: number;
  submittedBy: string;
  decidedAt?: number;
  decidedBy?: string;
  changeNote?: string;
}

export interface Draft {
  title: string;
  doc?: PMNode;
  updatedAt: number;
}

export interface ActivityDoc {
  id: string;
  at: number;
  actorName: string;
  role: Role | "system";
  text: string;
}

export interface FileMeta {
  id: string;
  name: string;
  type: string;
  size: number;
  uploadedBy: string;
  uploaderName: string;
  uploadedAt: number;
}

export type ChangeStatus = "draft" | "sent" | "approved" | "declined";

/** A client message compared with the approved brief, with the extra time and cost it would add. */
export interface ChangeRequestDoc {
  id: string;
  number: number;
  /** What the client wrote. */
  message: string;
  /** Approved brief version the message was compared with. */
  baseVersion: number;
  items: ChangeItem[];
  rate: number;
  hours: number;
  cost: number;
  days: number;
  summary: string;
  status: ChangeStatus;
  createdAt: number;
  sentAt?: number;
  decidedAt?: number;
  decidedBy?: string;
  declineNote?: string;
}

export interface ProjectDoc {
  id: string;
  /** Demo namespace. Set only on demonstration data. */
  ns?: string;
  name: string;
  type: ProjectType;
  description: string;
  deadline?: string;
  budget?: string;
  status: ProjectStatus;
  clientId?: string;
  clientName?: string;
  clientEmail?: string;
  freelancerId?: string;
  freelancerName?: string;
  /** The text the client wrote (or the freelancer pasted). */
  request: string;
  /** Latest analysis. Freelancer-only until a version is sent. */
  review?: Review;
  draft?: Draft;
  versions: BriefVersion[];
  /** Version number the client has approved, if any. */
  approvedVersion?: number;
  questions: QuestionDoc[];
  deliverables: DeliverableDoc[];
  comments: CommentDoc[];
  activity: ActivityDoc[];
  files: FileMeta[];
  changeRequests?: ChangeRequestDoc[];
  quote?: QuoteDoc;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

/** Progress is derived from real data, never typed in by hand. */
export function progressOf(p: Pick<ProjectDoc, "status" | "deliverables">): number {
  if (p.status === "completed") return 100;
  const total = p.deliverables.length;
  const done = p.deliverables.filter((d) => d.done).length;
  if (total > 0 && (p.status === "in_progress" || p.status === "approved")) return Math.round((done / total) * 90) + (p.status === "in_progress" ? 5 : 0);
  const base: Record<ProjectStatus, number> = {
    requested: 5,
    drafting: 20,
    awaiting_client: 40,
    changes_requested: 30,
    approved: 55,
    in_progress: 60,
    completed: 100,
  };
  return base[p.status];
}

export function latestVersion(p: Pick<ProjectDoc, "versions">): BriefVersion | undefined {
  return p.versions[p.versions.length - 1];
}

export interface InboxItem {
  id: string;
  name: string;
  type: ProjectType;
  description: string;
  deadline?: string;
  budget?: string;
  clientName?: string;
  createdAt: number;
}

export interface ProjectsPayload {
  projects: ProjectDoc[];
  inbox: InboxItem[];
}

export const PROJECT_STATUSES = Object.keys(STATUS_LABEL) as ProjectStatus[];

/** What is waiting for the client on one project: a brief, change requests and a quote. */
export function waitingOnClient(p: Pick<ProjectDoc, "status" | "changeRequests" | "quote">) {
  const brief = p.status === "awaiting_client" ? 1 : 0;
  const changes = (p.changeRequests ?? []).filter((c) => c.status === "sent").length;
  const quote = p.quote?.status === "sent" ? 1 : 0;
  return { brief, changes, quote, total: brief + changes + quote };
}
