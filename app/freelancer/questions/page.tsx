"use client";
import { useState } from "react";
import { QuestionRow } from "@/components/freelancer/Questions";
import { usePortal } from "@/components/portal/PortalProvider";
import { Empty, PageHeader } from "@/components/portal/ui";

const FILTERS = [["answered", "Answered"], ["sent", "Waiting for client"], ["draft", "Drafts"], ["resolved", "Resolved"], ["all", "All"]] as const;

export default function ClientQuestions() {
  const { projects } = usePortal();
  const [f, setF] = useState<(typeof FILTERS)[number][0]>("answered");
  const count = (s: string) => projects.reduce((n, p) => n + p.questions.filter((q) => s === "all" || q.status === s).length, 0);
  const rows = projects.flatMap((p) => p.questions.map((q) => ({ p, q }))).filter(({ q }) => f === "all" || q.status === f);
  return (
    <div>
      <PageHeader title="Client Questions" subtitle="Draft, edit and send questions, read the answers, and mark each one resolved. Open a project to generate new questions from its analysis." />
      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Filter questions">
        {FILTERS.map(([id, label]) => <button key={id} role="tab" aria-selected={f === id} onClick={() => setF(id)} className={`rounded-full border-[1.5px] px-3.5 py-1.5 text-sm font-semibold ${f === id ? "border-[#1c1b19] bg-[var(--color-accent)]" : "border-fg/20 bg-white text-muted hover:text-fg"}`}>{label} <span className="ml-1 font-mono text-xs">{count(id)}</span></button>)}
      </div>
      {rows.length === 0 ? <Empty title="Nothing here" body={f === "answered" ? "When a client answers a question, it will show up here for you to resolve." : "No questions in this group."} /> : <ul className="space-y-3">{rows.map(({ p, q }) => <QuestionRow key={q.id} project={p} q={q} showProject />)}</ul>}
    </div>
  );
}
