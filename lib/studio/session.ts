"use client";
import type { ProjectType, Question, Review } from "@/lib/core/types";
import type { PMNode } from "@/lib/core/export";

/** Set by the landing-page demo to open its request in the studio. Read once, then removed. */
export const HANDOFF_KEY = "briefready.handoff";

export type Step = "paste" | "review" | "brief";

export interface Session {
  id: string;
  createdAt: number;
  updatedAt: number;
  step: Step;
  request: string;
  projectType: ProjectType;
  mask: boolean;
  review?: Review;
  brief?: { html: string; doc?: PMNode; version: number; title: string };
  questions?: Question[];
}

const KEY = "briefready.sessions.v1";
const CURRENT = "briefready.current.v1";
const MAX = 25;

export function newSession(): Session {
  const now = Date.now();
  return {
    id: `s${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    createdAt: now,
    updatedAt: now,
    step: "paste",
    request: "",
    projectType: "website",
    mask: false,
  };
}

/** Drafts live only in this browser. Every access is guarded: storage can be blocked. */
export function loadSessions(): Session[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as Session[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveSession(s: Session) {
  try {
    const list = loadSessions().filter((x) => x.id !== s.id);
    if (s.request.trim() || s.review) list.unshift(s);
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
    localStorage.setItem(CURRENT, s.id);
  } catch {
    /* storage full or blocked: the app still works without drafts */
  }
}

export function deleteSession(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(loadSessions().filter((x) => x.id !== id)));
  } catch {
    /* ignore */
  }
}

export function loadCurrent(): Session | null {
  try {
    const id = localStorage.getItem(CURRENT);
    return loadSessions().find((s) => s.id === id) ?? null;
  } catch {
    return null;
  }
}

export function sessionTitle(s: Session): string {
  if (s.brief?.title) return s.brief.title;
  const t = s.request.trim().replace(/\s+/g, " ");
  return t ? (t.length > 48 ? t.slice(0, 48) + "…" : t) : "Untitled draft";
}
