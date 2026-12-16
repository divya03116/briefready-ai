"use client";
import { Download, FilePlus2, FileText, Loader2, Plus, Send, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/studio/Toast";
import { usePortal } from "@/components/portal/PortalProvider";
import { Card, Empty, Field } from "@/components/portal/ui";
import { DEFAULT_RATE } from "@/lib/core/estimate";
import { percentTotal, spreadMilestones, type Milestone, type QuoteDoc } from "@/lib/core/pricing";
import { dateLabel } from "@/lib/portal/api";
import type { ProjectDoc } from "@/lib/portal/types";
import { rupees } from "@/components/portal/changeKinds";

const STATUS: Record<QuoteDoc["status"], { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "bg-fg/8 text-muted" },
  sent: { label: "Waiting for client", cls: "bg-[#f5c518]/40 text-[#6b5200]" },
  accepted: { label: "Accepted", cls: "bg-ok/15 text-[#1f6a4e]" },
  declined: { label: "Declined", cls: "bg-miss/12 text-[#9c2f28]" },
};

export function QuoteBuilder({ project }: { project: ProjectDoc }) {
  const { act } = usePortal();
  const notify = useToast();
  const q = project.quote;
  const [rate, setRate] = useState(String(q?.rate ?? DEFAULT_RATE));
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string) => { setBusy(true); try { await fn(); if (ok) notify(ok); } catch { /* toast */ } finally { setBusy(false); } };

  if (project.approvedVersion === undefined) {
    return <Empty title="A quote starts from an approved brief" body="Once the client approves a brief, this tab turns its confirmed requirements into a fixed-price quote with milestones and a PDF agreement." />;
  }
  if (!q) {
    return (
      <Card>
        <div className="flex flex-wrap items-start gap-4">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--color-accent)] ring-1 ring-[#1c1b19]"><FileText size={20} /></span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-semibold">Build a quote from the approved brief</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">Only confirmed requirements are priced. Anything still unclear is listed as not included. You can change every number before it goes to the client.</p>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <div className="w-40"><Field label="Hourly rate (₹)"><input className="field" inputMode="numeric" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, ""))} /></Field></div>
              <button className="btn-primary" disabled={busy || !Number(rate)} onClick={() => run(() => act(project.id, { action: "quote_create", rate: Number(rate) }), "Quote built")}>
                {busy ? <Loader2 size={15} className="animate-spin" /> : <FilePlus2 size={15} />} Build quote
              </button>
            </div>
          </div>
        </div>
      </Card>
    );
  }
  return <QuoteEditor key={`${q.revision}-${q.status}-${q.updatedAt}`} project={project} q={q} />;
}

interface EditLine { id: string; text: string; hours: string }

function QuoteEditor({ project, q }: { project: ProjectDoc; q: QuoteDoc }) {
  const { act } = usePortal();
  const notify = useToast();
  const locked = q.status === "sent" || q.status === "accepted";
  const [rate, setRate] = useState(String(q.rate));
  const [lines, setLines] = useState<EditLine[]>(q.lines.map((l) => ({ id: l.id, text: l.text, hours: String(l.hours) })));
  const [ms, setMs] = useState<Milestone[]>(q.milestones);
  const [valid, setValid] = useState(q.validUntil);
  const [terms, setTerms] = useState(q.terms.join("\n"));
  const [busy, setBusy] = useState(false);

  const r = Number(rate) || q.rate;
  const hours = lines.reduce((n, l) => n + (Number(l.hours) || 0), 0);
  const total = Math.round((hours * r) / 50) * 50;
  const spread = spreadMilestones(ms, total);
  const pct = percentTotal(ms);
  const problem = pct !== 100 ? `Milestone percentages add up to ${pct}, not 100.` : lines.some((l) => !l.text.trim()) ? "Every line needs a description." : total <= 0 ? "Add some hours first." : "";

  const run = async (fn: () => Promise<unknown>, ok?: string) => { setBusy(true); try { await fn(); if (ok) notify(ok); } catch { /* toast */ } finally { setBusy(false); } };
  const save = () =>
    act(project.id, {
      action: "quote_update",
      rate: r,
      lines: lines.map((l) => ({ id: l.id, text: l.text.trim(), hours: Number(l.hours) || 0 })),
      milestones: ms.map((m) => ({ id: m.id, title: m.title.trim() || "Milestone", description: m.description, percent: Number(m.percent) || 1, due: m.due })),
      validUntil: valid,
      terms: terms.split("\n").map((t) => t.trim()).filter(Boolean),
    });
  const st = STATUS[q.status];

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-lg font-semibold">Quote {q.revision}</h2>
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${st.cls}`}>{st.label}</span>
          <span className="ml-auto text-xs text-muted">Built from approved brief v{q.baseVersion}</span>
        </div>
        {q.status === "accepted" && <p className="mt-3 rounded-xl bg-ok/12 px-3.5 py-2.5 text-sm text-[#1f6a4e]">Accepted by <strong>{q.signedName}</strong> on {q.decidedAt ? dateLabel(q.decidedAt) : ""}. Work can start.</p>}
        {q.status === "declined" && <p className="mt-3 rounded-xl bg-miss/10 px-3.5 py-2.5 text-sm text-[#9c2f28]">Declined by {q.decidedBy}.{q.declineNote ? ` They said: “${q.declineNote}”` : ""} Adjust it below and send it again.</p>}
        {q.status === "sent" && <p className="mt-3 rounded-xl bg-[#f5c518]/25 px-3.5 py-2.5 text-sm">Sent {q.sentAt ? dateLabel(q.sentAt) : ""}. The client can accept or decline it. To change it, withdraw it first.</p>}

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2 pr-3 font-medium">Work</th><th className="w-24 py-2 text-right font-medium">Hours</th><th className="w-28 py-2 text-right font-medium">Amount</th>{!locked && <th className="w-10" />}</tr></thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={l.id} className="border-b border-line/70">
                  <td className="py-1.5 pr-3">{locked ? l.text : <input className="field !py-1.5" value={l.text} maxLength={200} onChange={(e) => setLines(lines.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)))} aria-label="Work item" />}</td>
                  <td className="py-1.5 text-right">{locked ? Number(l.hours) : <input className="field !w-20 !py-1.5 text-right font-mono" inputMode="decimal" value={l.hours} onChange={(e) => setLines(lines.map((x, k) => (k === i ? { ...x, hours: e.target.value.replace(/[^\d.]/g, "") } : x)))} aria-label={`Hours for ${l.text}`} />}</td>
                  <td className="py-1.5 text-right font-mono tabular-nums">{rupees(Math.round((Number(l.hours) || 0) * r))}</td>
                  {!locked && <td className="py-1.5 text-right"><button className="btn-ghost !px-2 !py-1" onClick={() => setLines(lines.filter((_, k) => k !== i))} disabled={lines.length <= 1} aria-label={`Remove ${l.text}`}><Trash2 size={14} /></button></td>}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td className="pt-3 font-display text-base font-semibold">Fixed price</td><td className="pt-3 text-right font-mono">{hours}</td><td className="pt-3 text-right font-display text-lg font-semibold tabular-nums">{rupees(locked ? q.total : total)}</td>{!locked && <td />}</tr>
            </tfoot>
          </table>
        </div>
        {!locked && (
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <button className="btn-ghost !py-1.5 text-xs" onClick={() => setLines([...lines, { id: `new-${Date.now()}`, text: "", hours: "1" }])} disabled={lines.length >= 40}><Plus size={13} /> Add a line</button>
            <div className="w-36"><Field label="Hourly rate (₹)"><input className="field !py-1.5" inputMode="numeric" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, ""))} /></Field></div>
            <div className="w-44"><Field label="Quote valid until"><input type="date" className="field !py-1.5" value={valid} onChange={(e) => setValid(e.target.value)} /></Field></div>
          </div>
        )}
        {q.exclusions.length > 0 && (
          <div className="mt-4 rounded-xl bg-[#f7f2e8] p-3.5 text-sm">
            <p className="font-semibold">Not included until clarified</p>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-muted">{q.exclusions.map((e) => <li key={e}>{e}</li>)}</ul>
          </div>
        )}
      </Card>

      <Card>
        <h2 className="font-display text-lg font-semibold">Payment milestones</h2>
        <div className="mt-3 space-y-3">
          {spread.map((m, i) => (
            <div key={m.id} className="grid gap-2 rounded-xl border border-line bg-white p-3 sm:grid-cols-[1.3fr_1fr_90px_110px] sm:items-end">
              {locked ? (
                <>
                  <div><p className="font-semibold">{m.title}</p><p className="text-xs text-muted">{m.description}</p></div>
                  <p className="text-sm">Due {new Date(`${m.due}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}</p>
                  <p className="font-mono text-sm">{m.percent}%</p>
                  <p className="font-mono text-sm font-semibold">{rupees(m.amount)}</p>
                </>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <input className="field !py-1.5 font-semibold" value={m.title} maxLength={80} onChange={(e) => setMs(ms.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))} aria-label="Milestone title" />
                    <input className="field !py-1.5 text-xs" value={m.description} maxLength={300} onChange={(e) => setMs(ms.map((x, k) => (k === i ? { ...x, description: e.target.value } : x)))} aria-label="What this milestone covers" />
                  </div>
                  <Field label="Due"><input type="date" className="field !py-1.5" value={m.due} onChange={(e) => setMs(ms.map((x, k) => (k === i ? { ...x, due: e.target.value } : x)))} /></Field>
                  <Field label="%"><input className="field !py-1.5 text-right font-mono" inputMode="numeric" value={String(m.percent)} onChange={(e) => setMs(ms.map((x, k) => (k === i ? { ...x, percent: (Number(e.target.value.replace(/\D/g, "")) || 0) } : x)))} /></Field>
                  <p className="pb-2 text-right font-mono text-sm font-semibold">{rupees(m.amount)}</p>
                </>
              )}
            </div>
          ))}
        </div>
        {!locked && <p className={`mt-2 text-xs ${pct === 100 ? "text-muted" : "text-[#9c2f28]"}`}>Percentages add up to {pct}%.</p>}
      </Card>

      <Card>
        <h2 className="font-display text-lg font-semibold">Terms</h2>
        {locked ? <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">{q.terms.map((t) => <li key={t}>{t}</li>)}</ol> : (
          <Field label="One term per line"><textarea className="field mt-1 h-40 resize-y text-sm" value={terms} onChange={(e) => setTerms(e.target.value)} /></Field>
        )}
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        {!locked && (
          <>
            <button className="btn-primary" disabled={busy || !!problem || !project.clientId} title={!project.clientId ? "Invite the client first" : problem || undefined}
              onClick={() => run(async () => { await save(); await act(project.id, { action: "quote_send" }); }, "Quote sent to the client")}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Send to client
            </button>
            <button className="btn-ghost" disabled={busy || !!problem} onClick={() => run(save, "Quote saved")}>Save draft</button>
            <button className="btn-ghost" disabled={busy} onClick={() => { if (confirm("Rebuild the quote from the approved brief? Your edits to this draft will be replaced.")) void run(() => act(project.id, { action: "quote_create", rate: r }), "Quote rebuilt"); }}>Rebuild from brief</button>
          </>
        )}
        {q.status === "sent" && <button className="btn-ghost" disabled={busy} onClick={() => run(() => act(project.id, { action: "quote_withdraw" }), "Quote withdrawn. You can edit it now.")}><Undo2 size={14} /> Withdraw to edit</button>}
        <a className="btn-ghost" href={`/api/projects/${project.id}/agreement`}><Download size={14} /> Download agreement (PDF)</a>
        {problem && !locked && <span className="text-xs text-[#9c2f28]">{problem}</span>}
      </div>
    </div>
  );
}
