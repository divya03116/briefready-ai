"use client";
import { Check, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { useState } from "react";
import { usePortal } from "@/components/portal/PortalProvider";
import { Progress } from "@/components/portal/ui";
import type { ProjectDoc } from "@/lib/portal/types";

type Filter = "all" | "open" | "done";

export function Deliverables({ project, compact }: { project: ProjectDoc; compact?: boolean }) {
  const { act } = usePortal();
  const [text, setText] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    try { await fn(); } catch { /* toast shown */ } finally { setBusy(null); }
  };
  const done = project.deliverables.filter((d) => d.done).length;
  const total = project.deliverables.length;
  const list = project.deliverables.filter((d) => filter === "all" || (filter === "done" ? d.done : !d.done));

  return (
    <div>
      {!compact && total > 0 && <div className="mb-4"><Progress value={Math.round((done / total) * 100)} /><p className="mt-1 text-xs text-muted">{done} of {total} done</p></div>}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (!t) return; run("add", async () => { await act(project.id, { action: "deliverable", op: "add", text: t }); setText(""); }); }}>
        <input className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a deliverable, e.g. Contact form with email notification" maxLength={240} aria-label={`New deliverable for ${project.name}`} />
        <button className="btn-primary shrink-0 !px-4" disabled={!text.trim() || busy === "add"}><Plus size={17} /> Add</button>
      </form>
      {total > 0 && (
        <div className="mt-3 flex gap-1.5" role="tablist" aria-label="Filter deliverables">
          {(["all", "open", "done"] as Filter[]).map((f) => (
            <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${filter === f ? "border-[#1c1b19] bg-[var(--color-accent)]" : "border-fg/20 bg-white text-muted"}`}>{f === "open" ? "To do" : f === "done" ? "Done" : "All"}</button>
          ))}
        </div>
      )}
      <ul className="mt-3 space-y-2">
        {list.map((d) => (
          <li key={d.id} className="flex items-center gap-3 rounded-xl border border-line bg-white px-3 py-2.5">
            <input type="checkbox" checked={d.done} onChange={() => run(d.id, () => act(project.id, { action: "deliverable", op: "toggle", id: d.id }))} className="h-5 w-5 shrink-0 accent-[#1c1b19]" aria-label={`${d.done ? "Reopen" : "Complete"}: ${d.text}`} />
            {editing === d.id ? (
              <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); run(d.id, async () => { await act(project.id, { action: "deliverable", op: "update", id: d.id, text: draft.trim() }); setEditing(null); }); }}>
                <input autoFocus className="field !py-1.5" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={240} aria-label="Edit deliverable" />
                <button className="btn-primary !px-3 !py-1.5" aria-label="Save" disabled={!draft.trim()}><Check size={15} /></button>
                <button type="button" className="btn-ghost !px-3 !py-1.5" aria-label="Cancel" onClick={() => setEditing(null)}><X size={15} /></button>
              </form>
            ) : (
              <>
                <span className={`flex-1 text-sm ${d.done ? "text-muted line-through" : ""}`}>{d.text}</span>
                {d.done && <button className="rounded-lg p-1.5 text-muted hover:bg-fg/5 hover:text-fg" aria-label={`Reopen ${d.text}`} title="Reopen" onClick={() => run(d.id, () => act(project.id, { action: "deliverable", op: "toggle", id: d.id }))}><RotateCcw size={15} /></button>}
                <button className="rounded-lg p-1.5 text-muted hover:bg-fg/5 hover:text-fg" aria-label={`Edit ${d.text}`} title="Edit" onClick={() => { setEditing(d.id); setDraft(d.text); }}><Pencil size={15} /></button>
                <button className="rounded-lg p-1.5 text-muted hover:bg-miss/10 hover:text-miss" aria-label={`Delete ${d.text}`} title="Delete" onClick={() => run(d.id, () => act(project.id, { action: "deliverable", op: "delete", id: d.id }))}><Trash2 size={15} /></button>
              </>
            )}
          </li>
        ))}
      </ul>
      {total === 0 && <p className="mt-4 text-sm text-muted">No deliverables yet. Add what you&apos;ll hand over to the client.</p>}
      {total > 0 && list.length === 0 && <p className="mt-4 text-sm text-muted">Nothing in this filter.</p>}
    </div>
  );
}
