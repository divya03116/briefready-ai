"use client";
import { Check, Loader2, Pencil } from "lucide-react";
import { useState } from "react";
import { ago } from "@/lib/portal/api";
import type { ProjectDoc, QuestionDoc } from "@/lib/portal/types";
import { usePortal } from "@/components/portal/PortalProvider";
import { useToast } from "@/components/studio/Toast";

export function QuestionAnswer({ project, q, showProject }: { project: ProjectDoc; q: QuestionDoc; showProject?: boolean }) {
  const { act } = usePortal();
  const notify = useToast();
  const [editing, setEditing] = useState(q.status === "sent");
  const [text, setText] = useState(q.answer ?? "");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      await act(project.id, { action: "answer", id: q.id, answer: text.trim() });
      notify(q.status === "answered" ? "Answer updated" : "Answer sent to your freelancer");
      setEditing(false);
    } catch {
      /* toast already shown */
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="rounded-2xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        {showProject && <span className="font-semibold text-fg">{project.name}</span>}
        {q.requirement && <span className="rounded-full bg-fg/6 px-2 py-0.5">About: {q.requirement}</span>}
        <span className={`rounded-full px-2 py-0.5 font-semibold ${q.status === "resolved" ? "bg-ok/15 text-[#1f6a4e]" : q.status === "answered" ? "bg-fg/8" : "bg-[#f5c518]/40 text-[#6b5200]"}`}>
          {q.status === "resolved" ? "Resolved" : q.status === "answered" ? "Answered" : "Needs your answer"}
        </span>
        <span className="ml-auto">{q.sentAt ? `Asked ${ago(q.sentAt)}` : ""}</span>
      </div>
      <p className="mt-2 font-medium">{q.text}</p>
      {editing && q.status !== "resolved" ? (
        <div className="mt-3">
          <textarea className="field min-h-[84px]" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your answer…" aria-label={`Answer to: ${q.text}`} maxLength={2000} />
          <div className="mt-2 flex gap-2">
            <button className="btn-primary !py-2 text-sm" disabled={busy || !text.trim()} onClick={save}>{busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} {q.status === "answered" ? "Save changes" : "Send answer"}</button>
            {q.status === "answered" && <button className="btn-ghost !py-2 text-sm" onClick={() => { setEditing(false); setText(q.answer ?? ""); }}>Cancel</button>}
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded-xl bg-[#f7f2e8] px-3.5 py-3 text-sm">
          <p className="whitespace-pre-wrap">{q.answer}</p>
          <div className="mt-2 flex items-center justify-between text-xs text-muted">
            <span>{q.answeredAt ? `You answered ${ago(q.answeredAt)}` : ""}</span>
            {q.status === "answered" && <button className="inline-flex items-center gap-1 font-semibold text-fg underline-offset-2 hover:underline" onClick={() => setEditing(true)}><Pencil size={13} /> Edit answer</button>}
          </div>
        </div>
      )}
    </li>
  );
}
