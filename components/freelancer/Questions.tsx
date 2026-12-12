"use client";
import { Bot, Check, Loader2, Pencil, Send, Sparkles, Trash2, Undo2, X } from "lucide-react";
import { useState } from "react";
import { rankQuestions } from "@/lib/core/brief";
import { ago, api } from "@/lib/portal/api";
import type { ProjectDoc, QuestionDoc } from "@/lib/portal/types";
import { usePortal } from "@/components/portal/PortalProvider";
import { useToast } from "@/components/studio/Toast";

const STATUS: Record<QuestionDoc["status"], { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "bg-fg/8 text-muted" },
  sent: { label: "Waiting for client", cls: "bg-[#f5c518]/40 text-[#6b5200]" },
  answered: { label: "Answered", cls: "bg-ok/15 text-[#1f6a4e]" },
  resolved: { label: "Resolved", cls: "bg-ok/20 text-[#1f6a4e]" },
};

export function QuestionRow({ project, q, showProject }: { project: ProjectDoc; q: QuestionDoc; showProject?: boolean }) {
  const { act } = usePortal();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(q.text);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); try { await fn(); } catch { /* toast shown */ } finally { setBusy(false); } };
  const op = (o: "send" | "delete" | "resolve" | "reopen") => run(() => act(project.id, { action: "question", op: o, id: q.id }));
  const s = STATUS[q.status];

  return (
    <li className="rounded-2xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {showProject && <span className="font-semibold">{project.name}</span>}
        <span className={`rounded-full px-2 py-0.5 font-semibold ${s.cls}`}>{s.label}</span>
        {q.requirement && <span className="rounded-full bg-fg/6 px-2 py-0.5 text-muted">About: {q.requirement}</span>}
        {q.sentAt && <span className="ml-auto text-muted">Sent {ago(q.sentAt)}</span>}
      </div>
      {editing ? (
        <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await act(project.id, { action: "question", op: "edit", id: q.id, text: text.trim() }); setEditing(false); }); }}>
          <input autoFocus className="field" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label="Edit question" />
          <button className="btn-primary !px-3" disabled={!text.trim() || busy} aria-label="Save question"><Check size={16} /></button>
          <button type="button" className="btn-ghost !px-3" onClick={() => { setEditing(false); setText(q.text); }} aria-label="Cancel"><X size={16} /></button>
        </form>
      ) : (
        <p className="mt-2 font-medium">{q.text}</p>
      )}
      {q.answer && (
        <div className="mt-3 rounded-xl bg-[#f7f2e8] px-3.5 py-3 text-sm">
          <p className="whitespace-pre-wrap">{q.answer}</p>
          <p className="mt-1.5 text-xs text-muted">{project.clientName ?? "Client"} answered {q.answeredAt ? ago(q.answeredAt) : ""}</p>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {q.status === "draft" && <>
          <button className="btn-primary !py-1.5 text-xs" disabled={busy || !project.clientId} title={project.clientId ? undefined : "Invite the client first"} onClick={() => op("send")}><Send size={13} /> Send to client</button>
          <button className="btn-ghost !py-1.5 text-xs" onClick={() => setEditing(true)}><Pencil size={13} /> Edit</button>
          <button className="btn-ghost !py-1.5 text-xs" disabled={busy} onClick={() => op("delete")}><Trash2 size={13} /> Delete</button>
        </>}
        {q.status === "sent" && <button className="btn-ghost !py-1.5 text-xs" onClick={() => setEditing(true)}><Pencil size={13} /> Edit wording</button>}
        {q.status === "answered" && <button className="btn-primary !py-1.5 text-xs" disabled={busy} onClick={() => op("resolve")}><Check size={13} /> Mark resolved</button>}
        {q.status === "resolved" && <button className="btn-ghost !py-1.5 text-xs" disabled={busy} onClick={() => op("reopen")}><Undo2 size={13} /> Reopen</button>}
      </div>
    </li>
  );
}

export function QuestionsPanel({ project }: { project: ProjectDoc }) {
  const { act } = usePortal();
  const notify = useToast();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const drafts = project.questions.filter((q) => q.status === "draft").length;

  const run = async (k: string, fn: () => Promise<unknown>) => { setBusy(k); try { await fn(); } catch { /* toast shown */ } finally { setBusy(null); } };

  const fromAnalysis = () =>
    run("gen", async () => {
      if (!project.review) return notify("Analyse the request first, then generate questions from it.", "warn");
      const items = rankQuestions(project.review.points, project.review.projectType, 7, 5).map((q) => ({ text: q.text, requirement: project.review!.points.find((p) => p.question === q.text)?.title }));
      const before = project.questions.length;
      const next = await act(project.id, { action: "question", op: "add_many", items });
      notify(next.questions.length > before ? `${next.questions.length - before} question(s) drafted from the analysis` : "Those questions are already on the list");
    });

  const fromAi = () =>
    run("ai", async () => {
      try {
        const res = await api<{ text: string }>("/api/assistant", { projectId: project.id, task: "questions" });
        const items = res.text.split("\n").map((l) => l.replace(/^\s*(\d+[.)]|[-*•])\s*/, "").trim()).filter((l) => l.length > 8 && l.length <= 500).slice(0, 8).map((t) => ({ text: t }));
        if (!items.length) return notify("The AI didn't return usable questions. Try again.", "warn");
        await act(project.id, { action: "question", op: "add_many", items });
        notify(`${items.length} AI-drafted question(s) added. Check the wording before sending.`);
      } catch (e) {
        notify((e as Error).message, "warn");
      }
    });

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button className="btn-ghost text-sm" disabled={busy !== null} onClick={fromAnalysis}>{busy === "gen" ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} Generate from analysis</button>
        <button className="btn-ghost text-sm" disabled={busy !== null} onClick={fromAi}>{busy === "ai" ? <Loader2 size={15} className="animate-spin" /> : <Bot size={15} />} Ask AI for more</button>
        {drafts > 0 && <button className="btn-primary text-sm" disabled={busy !== null || !project.clientId} title={project.clientId ? undefined : "Invite the client first"} onClick={() => run("all", async () => { await act(project.id, { action: "question", op: "send_all" }); notify(`${drafts} question(s) sent to ${project.clientName}`); })}><Send size={15} /> Send {drafts} draft{drafts === 1 ? "" : "s"} to client</button>}
      </div>
      {!project.clientId && <p className="mt-2 text-sm text-[#8a5a00]">Questions can be drafted now. To send them, invite the client from the Overview tab.</p>}
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (!t) return; run("add", async () => { await act(project.id, { action: "question", op: "add", text: t }); setText(""); }); }}>
        <input className="field" placeholder="Write your own question for the client" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label="New question" />
        <button className="btn-ghost shrink-0" disabled={!text.trim() || busy === "add"}>Add</button>
      </form>
      <ul className="mt-4 space-y-3">{project.questions.map((q) => <QuestionRow key={q.id} project={project} q={q} />)}</ul>
      {project.questions.length === 0 && <p className="mt-4 text-sm text-muted">No questions yet.</p>}
    </div>
  );
}
