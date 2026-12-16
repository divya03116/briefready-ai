"use client";
import { Check, Loader2, X } from "lucide-react";
import { useState } from "react";
import { KIND, rupees } from "@/components/portal/changeKinds";
import { usePortal } from "@/components/portal/PortalProvider";
import { Card } from "@/components/portal/ui";
import { useToast } from "@/components/studio/Toast";
import { ago, dateLabel } from "@/lib/portal/api";
import type { ChangeRequestDoc, ProjectDoc } from "@/lib/portal/types";

const STATUS = {
  sent: { label: "Needs your answer", cls: "bg-[#f5c518]/45 text-[#6b5200]" },
  approved: { label: "Approved", cls: "bg-ok/15 text-[#1f6a4e]" },
  declined: { label: "Declined", cls: "bg-miss/12 text-[#9c2f28]" },
  draft: { label: "Draft", cls: "bg-fg/8 text-muted" },
} as const;

export function ChangeDecision({ project, cr }: { project: ProjectDoc; cr: ChangeRequestDoc }) {
  const { act } = usePortal();
  const notify = useToast();
  const [busy, setBusy] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState("");
  const st = STATUS[cr.status];
  const priced = cr.items.filter((i) => i.kind === "new" || i.kind === "changed");
  const rest = cr.items.filter((i) => i.kind !== "new" && i.kind !== "changed");

  const decide = async (decision: "approve" | "decline") => {
    setBusy(true);
    try {
      await act(project.id, { action: "change_decide", id: cr.id, decision, note: note.trim() || undefined });
      notify(decision === "approve" ? "Change approved. It has been added to the work list." : "Change declined");
      setDeclining(false);
    } catch { /* toast */ } finally { setBusy(false); }
  };

  return (
    <Card className={cr.status === "sent" ? "!border-[#1c1b19] bg-[#fffaf0]" : ""}>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-display text-base font-semibold">Change request {cr.number}</span>
        <span className={`rounded-full px-2 py-0.5 font-semibold ${st.cls}`}>{st.label}</span>
        <span className="ml-auto text-muted">{cr.sentAt ? `Sent ${ago(cr.sentAt)}` : ""}</span>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm">{cr.summary}</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-[#f7f2e8] p-3"><p className="text-xs text-muted">Extra cost</p><p className="font-display text-2xl font-semibold tabular-nums">{rupees(cr.cost)}</p></div>
        <div className="rounded-xl bg-[#f7f2e8] p-3"><p className="text-xs text-muted">Extra time</p><p className="font-display text-2xl font-semibold tabular-nums">{cr.days} working day{cr.days === 1 ? "" : "s"}</p><p className="text-xs text-muted">about {cr.hours} hours of work</p></div>
      </div>

      {priced.length > 0 && (
        <>
          <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">What would be added or changed</p>
          <ul className="mt-1.5 divide-y divide-line rounded-xl border border-line bg-white">
            {priced.map((it) => (
              <li key={it.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5 text-sm">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${KIND[it.kind].cls}`}>{KIND[it.kind].label}</span>
                <span className="min-w-0 flex-1 font-medium">{it.title}{it.was && <span className="font-normal text-muted"> (was {it.was})</span>}</span>
                {it.hours > 0 && <span className="font-mono text-xs text-muted">{it.hours} h</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      {rest.length > 0 && <p className="mt-3 text-xs text-muted">Also in your message, at no extra cost: {rest.filter((i) => i.kind !== "unclear").map((i) => i.title).join(", ") || "nothing"}.{rest.some((i) => i.kind === "unclear") && " Some wording was too vague to price, so your freelancer will ask about it."}</p>}

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted">Your message</summary>
        <blockquote className="mt-2 whitespace-pre-wrap rounded-xl border-l-4 border-[var(--color-accent)] bg-[#f7f2e8] px-3.5 py-2.5">{cr.message}</blockquote>
      </details>

      {cr.status === "sent" ? (
        declining ? (
          <div className="mt-4 space-y-2">
            <label htmlFor={`decline-${cr.id}`} className="text-sm font-medium">Why are you declining? (optional)</label>
            <textarea id={`decline-${cr.id}`} className="field h-20 resize-y text-sm" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
            <div className="flex gap-2">
              <button className="btn-primary" disabled={busy} onClick={() => decide("decline")}>{busy && <Loader2 size={15} className="animate-spin" />} Decline change</button>
              <button className="btn-ghost" disabled={busy} onClick={() => setDeclining(false)}>Back</button>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button className="btn-primary" disabled={busy} onClick={() => decide("approve")}>{busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Approve this change ({rupees(cr.cost)})</button>
            <button className="btn-ghost" disabled={busy} onClick={() => setDeclining(true)}><X size={14} /> Decline</button>
            <p className="w-full text-xs text-muted">Nothing is added to your project until you approve. Your approved brief stays exactly as it is.</p>
          </div>
        )
      ) : (
        <p className="mt-3 text-sm text-muted">
          {cr.status === "approved" ? `You approved this on ${cr.decidedAt ? dateLabel(cr.decidedAt) : ""}.` : `You declined this on ${cr.decidedAt ? dateLabel(cr.decidedAt) : ""}.${cr.declineNote ? ` Your note: “${cr.declineNote}”` : ""}`}
        </p>
      )}
    </Card>
  );
}
