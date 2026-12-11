"use client";
import { useState } from "react";
import { QuestionAnswer } from "@/components/client/QuestionAnswer";
import { usePortal } from "@/components/portal/PortalProvider";
import { Empty, PageHeader } from "@/components/portal/ui";

const FILTERS = [["sent", "Needs your answer"], ["answered", "Answered"], ["resolved", "Resolved"], ["all", "All"]] as const;

export default function Clarifications() {
  const { projects } = usePortal();
  const [f, setF] = useState<(typeof FILTERS)[number][0]>("sent");
  const rows = projects.flatMap((p) => p.questions.map((q) => ({ p, q }))).filter(({ q }) => f === "all" || q.status === f).sort((a, b) => (b.q.sentAt ?? 0) - (a.q.sentAt ?? 0));
  const counts = (s: string) => projects.reduce((n, p) => n + p.questions.filter((q) => q.status === s).length, 0);
  return (
    <div>
      <PageHeader title="Clarifications" subtitle="Questions your freelancer needs answered so they can build exactly what you want." />
      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Filter questions">
        {FILTERS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={f === id} onClick={() => setF(id)} className={`rounded-full border-[1.5px] px-3.5 py-1.5 text-sm font-semibold transition ${f === id ? "border-[#1c1b19] bg-[var(--color-accent)]" : "border-fg/20 bg-white text-muted hover:text-fg"}`}>
            {label}{id !== "all" && <span className="ml-1.5 font-mono text-xs">{counts(id)}</span>}
          </button>
        ))}
      </div>
      {rows.length === 0 ? <Empty title={f === "sent" ? "No questions waiting" : "Nothing here"} body={f === "sent" ? "You've answered everything. Your freelancer will let you know if they need more." : "Questions will appear here as your freelancer sends them."} /> : (
        <ul className="space-y-3">{rows.map(({ p, q }) => <QuestionAnswer key={q.id} project={p} q={q} showProject />)}</ul>
      )}
    </div>
  );
}
