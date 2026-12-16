"use client";
import { BadgeCheck, Download, Loader2 } from "lucide-react";
import { useState } from "react";
import { rupees, shortDate } from "@/components/portal/changeKinds";
import { usePortal } from "@/components/portal/PortalProvider";
import { Card } from "@/components/portal/ui";
import { useToast } from "@/components/studio/Toast";
import { dateLabel } from "@/lib/portal/api";
import type { ProjectDoc } from "@/lib/portal/types";

export function QuoteReview({ project }: { project: ProjectDoc }) {
  const { act, user } = usePortal();
  const notify = useToast();
  const q = project.quote!;
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const expired = q.status === "sent" && q.validUntil < today;
  const approvedChanges = (project.changeRequests ?? []).filter((c) => c.status === "approved");

  const decide = async (decision: "accept" | "decline") => {
    setBusy(true);
    try {
      await act(project.id, { action: "quote_decide", decision, name: name.trim() || undefined, note: note.trim() || undefined });
      notify(decision === "accept" ? "Quote accepted. Your freelancer can start." : "Quote declined");
    } catch { /* toast */ } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <Card className={q.status === "sent" ? "!border-[#1c1b19] bg-[#fffaf0]" : ""}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-lg font-semibold">Quote from {project.freelancerName ?? "your freelancer"}</h2>
          {q.status === "accepted" && <span className="rounded-full bg-ok/15 px-2 py-0.5 text-xs font-semibold text-[#1f6a4e]">Accepted</span>}
          {q.status === "declined" && <span className="rounded-full bg-miss/12 px-2 py-0.5 text-xs font-semibold text-[#9c2f28]">Declined</span>}
          {q.status === "sent" && <span className="rounded-full bg-[#f5c518]/45 px-2 py-0.5 text-xs font-semibold text-[#6b5200]">Needs your answer</span>}
        </div>
        <p className="mt-1 text-sm text-muted">Based on the brief you approved (version {q.baseVersion}). {q.status === "sent" && (expired ? "This quote has expired." : `Open until ${shortDate(q.validUntil)}.`)}</p>

        <div className="mt-4 rounded-xl bg-[#f7f2e8] p-4">
          <p className="text-xs text-muted">Fixed price</p>
          <p className="font-display text-4xl font-semibold tabular-nums">{rupees(q.total)}</p>
          <p className="text-xs text-muted">One price for everything listed below. Anything extra needs your approval first.</p>
        </div>

        <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted">What is included</h3>
        <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm">{q.lines.map((l) => <li key={l.id}>{l.text}</li>)}</ul>
        {q.exclusions.length > 0 && (
          <>
            <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Not included until you clarify</h3>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm text-muted">{q.exclusions.map((e) => <li key={e}>{e}</li>)}</ul>
          </>
        )}

        <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted">When you pay</h3>
        <ul className="mt-1.5 divide-y divide-line rounded-xl border border-line bg-white">
          {q.milestones.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3.5 py-3 text-sm">
              <div className="min-w-0 flex-1"><p className="font-semibold">{m.title}</p><p className="text-xs text-muted">{m.description}</p></div>
              <span className="text-xs text-muted">by {shortDate(m.due)}</span>
              <span className="font-mono text-xs text-muted">{m.percent}%</span>
              <span className="font-mono font-semibold tabular-nums">{rupees(m.amount)}</span>
            </li>
          ))}
        </ul>

        {approvedChanges.length > 0 && <p className="mt-3 text-sm text-muted">Approved changes since the quote: {approvedChanges.map((c) => `Change ${c.number} (${rupees(c.cost)})`).join(", ")}. These are billed on top of this price.</p>}

        <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted">Terms</h3>
        <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-sm">{q.terms.map((t) => <li key={t}>{t}</li>)}</ol>
      </Card>

      {q.status === "sent" && (
        <Card>
          {declining ? (
            <div className="space-y-2">
              <label htmlFor="quote-decline" className="text-sm font-medium">What should change? (optional)</label>
              <textarea id="quote-decline" className="field h-20 resize-y text-sm" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="For example: the price is above my budget, or I want fewer pages." />
              <div className="flex gap-2"><button className="btn-primary" disabled={busy} onClick={() => decide("decline")}>{busy && <Loader2 size={15} className="animate-spin" />} Decline quote</button><button className="btn-ghost" onClick={() => setDeclining(false)}>Back</button></div>
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); void decide("accept"); }} className="space-y-3">
              <h3 className="font-display text-lg font-semibold">Accept this quote</h3>
              <p className="text-sm text-muted">Typing your full name below works as your signature. It is saved with the date and time.</p>
              <div className="max-w-sm">
                <label htmlFor="sign-name" className="text-sm font-medium">Your full name</label>
                <input id="sign-name" className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} placeholder={user.name} maxLength={80} autoComplete="name" />
              </div>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-[#1c1b19]" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I have read the quote and the terms, and I agree to {rupees(q.total)} for the work listed.</label>
              <div className="flex flex-wrap gap-2">
                <button className="btn-primary" disabled={busy || expired || !agree || name.trim().length < 3} title={expired ? "This quote has expired. Ask for a new one." : undefined}>
                  {busy ? <Loader2 size={15} className="animate-spin" /> : <BadgeCheck size={15} />} Accept and sign
                </button>
                <button type="button" className="btn-ghost" disabled={busy} onClick={() => setDeclining(true)}>Decline</button>
              </div>
              {expired && <p className="text-xs text-[#9c2f28]">This quote has expired. Ask your freelancer for a new one.</p>}
            </form>
          )}
        </Card>
      )}
      {q.status === "accepted" && <p className="rounded-xl bg-ok/12 px-4 py-3 text-sm text-[#1f6a4e]">You accepted this quote as <strong>{q.signedName}</strong> on {q.decidedAt ? dateLabel(q.decidedAt) : ""}.</p>}
      {q.status === "declined" && <p className="rounded-xl bg-miss/10 px-4 py-3 text-sm text-[#9c2f28]">You declined this quote. Your freelancer can send a new version.</p>}
      <a className="btn-ghost inline-flex" href={`/api/projects/${project.id}/agreement`}><Download size={14} /> Download agreement (PDF)</a>
    </div>
  );
}
