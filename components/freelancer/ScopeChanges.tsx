"use client";
import { GitCompareArrows, Loader2, Send, Trash2, X } from "lucide-react";
import { useState } from "react";
import { ImportPanel } from "@/components/studio/ImportPanel";
import { useToast } from "@/components/studio/Toast";
import { usePortal } from "@/components/portal/PortalProvider";
import { Card, Empty, Field } from "@/components/portal/ui";
import { DEFAULT_RATE } from "@/lib/core/estimate";
import { KIND, rupees } from "@/components/portal/changeKinds";
import { totalsFor } from "@/lib/core/scope";
import { ago, dateLabel } from "@/lib/portal/api";
import { analyzeRequest } from "@/lib/portal/analyze";
import type { ChangeRequestDoc, ProjectDoc } from "@/lib/portal/types";

const STATUS: Record<ChangeRequestDoc["status"], { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "bg-fg/8 text-muted" },
  sent: { label: "Waiting for client", cls: "bg-[#f5c518]/40 text-[#6b5200]" },
  approved: { label: "Approved", cls: "bg-ok/15 text-[#1f6a4e]" },
  declined: { label: "Declined", cls: "bg-miss/12 text-[#9c2f28]" },
};

export function ScopeChanges({ project }: { project: ProjectDoc }) {
  const { act, user } = usePortal();
  const notify = useToast();
  const [message, setMessage] = useState("");
  const [rate, setRate] = useState(String(project.quote?.rate ?? DEFAULT_RATE));
  const [busy, setBusy] = useState(false);
  const list = [...(project.changeRequests ?? [])].sort((a, b) => b.createdAt - a.createdAt);

  if (project.approvedVersion === undefined) {
    return (
      <Empty
        title="Nothing to compare against yet"
        body="The scope check compares a new client message with the brief the client approved. Once a brief is approved, paste any later message here to see what is new, what changed and what it adds in time and cost."
      />
    );
  }

  const compare = async () => {
    const text = message.trim();
    if (text.length < 5) return notify("Paste the client's new message first.", "warn");
    const r = Number(rate);
    if (!Number.isFinite(r) || r < 1) return notify("Enter your hourly rate as a number.", "warn");
    setBusy(true);
    try {
      const res = await analyzeRequest(text, project.type, false);
      if (!res.review) return notify(res.error ?? "The message could not be analysed. Please try again.", "warn");
      await act(project.id, { action: "change_create", message: text, review: res.review, rate: r });
      setMessage("");
      notify("Compared with the approved brief");
    } catch { /* toast */ } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">Check a new client message</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">Paste what the client wrote after approving the brief (version {project.approvedVersion}). Each point is compared with what was agreed, then priced as extra work only if it is new.</p>
          </div>
        </div>
        <div className="mt-4">
          <ImportPanel
            compact
            myName={user.name}
            onUse={(t) => setMessage((m) => (m.trim() ? `${m.trim()}\n${t}` : t))}
          />
        </div>
        <label htmlFor="scope-msg" className="sr-only">New client message</label>
        <textarea id="scope-msg" className="field mt-3 h-36 resize-y text-[15px]" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={6000} placeholder="For example: Can we also add online payments? And I'd like 8 posts now instead of 5." />
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="w-40"><Field label="Your hourly rate (₹)"><input className="field" inputMode="numeric" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, ""))} /></Field></div>
          <button className="btn-primary" disabled={busy || message.trim().length < 5} onClick={compare}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <GitCompareArrows size={15} />} Compare with approved brief
          </button>
        </div>
      </Card>

      {list.length === 0 ? (
        <p className="text-sm text-muted">No change requests yet. The first one you create will appear here.</p>
      ) : (
        list.map((cr) => <ChangeCard key={cr.id} project={project} cr={cr} />)
      )}
    </div>
  );
}

function ChangeCard({ project, cr }: { project: ProjectDoc; cr: ChangeRequestDoc }) {
  const { act } = usePortal();
  const notify = useToast();
  const locked = cr.status !== "draft";
  const [hours, setHours] = useState<Record<string, string>>({});
  const [removed, setRemoved] = useState<string[]>([]);
  const [rate, setRate] = useState(String(cr.rate));
  const [summary, setSummary] = useState(cr.summary);
  const [busy, setBusy] = useState(false);

  const items = cr.items.filter((i) => !removed.includes(i.id)).map((i) => ({ ...i, hours: hours[i.id] !== undefined ? Number(hours[i.id]) || 0 : i.hours }));
  const live = totalsFor(items, Number(rate) || cr.rate);
  const run = async (fn: () => Promise<unknown>, ok?: string) => { setBusy(true); try { await fn(); if (ok) notify(ok); } catch { /* toast */ } finally { setBusy(false); } };
  const save = () =>
    act(project.id, {
      action: "change_update",
      id: cr.id,
      summary,
      rate: Number(rate) || cr.rate,
      items: [
        ...removed.map((id) => ({ id, remove: true })),
        ...Object.entries(hours).filter(([id]) => !removed.includes(id)).map(([id, h]) => ({ id, hours: Number(h) || 0 })),
      ],
    });
  const st = STATUS[cr.status];
  const shown = locked ? cr : { ...cr, ...live };

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-display text-base font-semibold">Change request {cr.number}</span>
        <span className={`rounded-full px-2 py-0.5 font-semibold ${st.cls}`}>{st.label}</span>
        <span className="ml-auto text-muted">Compared with brief v{cr.baseVersion} · {ago(cr.createdAt)}</span>
      </div>
      <blockquote className="mt-3 rounded-xl border-l-4 border-[var(--color-accent)] bg-[#f7f2e8] px-3.5 py-2.5 text-sm whitespace-pre-wrap">{cr.message}</blockquote>

      <ul className="mt-4 divide-y divide-line rounded-xl border border-line bg-white">
        {items.map((it) => {
          const k = KIND[it.kind];
          const priced = it.kind === "new" || it.kind === "changed";
          return (
            <li key={it.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-3">
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${k.cls}`}>{k.label}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{it.title}{it.was && <span className="font-normal text-muted"> (was {it.was})</span>}</p>
                <p className="text-xs text-muted">{it.detail}{it.quote && <> · “{it.quote}”</>}</p>
              </div>
              {priced && (locked ? <span className="font-mono text-sm tabular-nums">{it.hours} h</span> : (
                <label className="flex items-center gap-1.5 text-xs text-muted">Hours
                  <input className="field !w-20 !py-1 text-right font-mono" inputMode="decimal" value={hours[it.id] ?? String(it.hours)} onChange={(e) => setHours({ ...hours, [it.id]: e.target.value.replace(/[^\d.]/g, "") })} aria-label={`Hours for ${it.title}`} />
                </label>
              ))}
              {!locked && <button className="btn-ghost !px-2 !py-1" onClick={() => setRemoved([...removed, it.id])} aria-label={`Remove ${it.title}`}><X size={14} /></button>}
            </li>
          );
        })}
      </ul>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-[#f7f2e8] p-3"><p className="text-xs text-muted">Extra time</p><p className="font-display text-2xl font-semibold tabular-nums">{shown.hours} h</p><p className="text-xs text-muted">about {shown.days} working day{shown.days === 1 ? "" : "s"}</p></div>
        <div className="rounded-xl bg-[#f7f2e8] p-3"><p className="text-xs text-muted">Extra cost</p><p className="font-display text-2xl font-semibold tabular-nums">{rupees(shown.cost)}</p><p className="text-xs text-muted">at {rupees(locked ? cr.rate : Number(rate) || cr.rate)} an hour</p></div>
        {!locked && <div className="rounded-xl bg-[#f7f2e8] p-3"><Field label="Hourly rate (₹)"><input className="field" inputMode="numeric" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, ""))} /></Field></div>}
      </div>

      <div className="mt-4">
        <Field label="Message to the client" hint={locked ? undefined : "Plain words. The client sees this with the list above."}>
          {locked ? <p className="whitespace-pre-wrap text-sm">{cr.summary}</p> : <textarea className="field h-28 resize-y text-sm" value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={2000} />}
        </Field>
      </div>

      {cr.status === "draft" ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn-primary" disabled={busy || !project.clientId || (live.hours <= 0 && !items.some((i) => i.kind === "changed"))} title={!project.clientId ? "Invite the client first" : undefined}
            onClick={() => run(async () => { await save(); await act(project.id, { action: "change_send", id: cr.id }); }, "Sent to the client")}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Send to client
          </button>
          <button className="btn-ghost" disabled={busy} onClick={() => run(async () => { await save(); setHours({}); setRemoved([]); }, "Changes saved")}>Save changes</button>
          <button className="btn-ghost" disabled={busy} onClick={() => run(() => act(project.id, { action: "change_delete", id: cr.id }), "Deleted")}><Trash2 size={14} /> Delete</button>
          {live.hours <= 0 && !items.some((i) => i.kind === "changed") && <p className="self-center text-xs text-muted">Nothing here adds work, so there is nothing for the client to approve.</p>}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">
          {cr.status === "sent" && `Sent ${cr.sentAt ? dateLabel(cr.sentAt) : ""}. Waiting for the client to approve or decline.`}
          {cr.status === "approved" && `Approved by ${cr.decidedBy} on ${cr.decidedAt ? dateLabel(cr.decidedAt) : ""}. The extra work is now on your deliverables list.`}
          {cr.status === "declined" && `Declined by ${cr.decidedBy} on ${cr.decidedAt ? dateLabel(cr.decidedAt) : ""}.${cr.declineNote ? ` They said: “${cr.declineNote}”` : ""}`}
        </p>
      )}
    </Card>
  );
}
