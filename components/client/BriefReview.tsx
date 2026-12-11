"use client";
import { AlertTriangle, BadgeCheck, CheckCircle2, FileQuestion, MessageSquarePlus, Send, Undo2 } from "lucide-react";
import { useState } from "react";
import type { Point } from "@/lib/core/types";
import { dateLabel } from "@/lib/portal/api";
import { latestVersion, type BriefVersion, type ProjectDoc } from "@/lib/portal/types";
import { BriefViewer } from "@/components/portal/BriefViewer";
import { usePortal } from "@/components/portal/PortalProvider";
import { Collapse, Modal } from "@/components/portal/ui";
import { useToast } from "@/components/studio/Toast";

function PointRow({ project, point, version }: { project: ProjectDoc; point: Point; version: BriefVersion }) {
  const { act } = usePortal();
  const notify = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const comments = project.comments.filter((c) => c.target === point.title && c.version === version.version);
  const canComment = version.status === "submitted";

  const send = async () => {
    setBusy(true);
    try {
      await act(project.id, { action: "comment", target: point.title, text: text.trim() });
      setText("");
      setOpen(false);
      notify("Comment added");
    } catch { /* toast shown */ } finally { setBusy(false); }
  };

  return (
    <li className="rounded-xl border border-line bg-white p-3.5">
      <div className="flex items-start justify-between gap-3">
        <p className="font-medium">{point.title}</p>
        {canComment && <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:bg-fg/5 hover:text-fg"><MessageSquarePlus size={14} /> Comment</button>}
      </div>
      {point.quote && <p className="mt-1 border-l-2 border-fg/25 pl-2.5 text-sm italic text-muted">“{point.quote}”</p>}
      {point.label === "unclear" && point.note && <p className="mt-1 text-sm text-[#8a5a00]">{point.note}</p>}
      {point.label === "missing" && <p className="mt-1 text-sm text-muted">Not mentioned in the request. Your freelancer may ask about it.</p>}
      {comments.map((c) => (
        <p key={c.id} className="mt-2 rounded-lg bg-[#f7f2e8] px-3 py-2 text-sm"><span className="font-semibold">{c.authorName}:</span> {c.text}</p>
      ))}
      {open && (
        <div className="mt-2">
          <textarea className="field min-h-[70px]" placeholder={`Add a comment about “${point.title}”`} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} aria-label={`Comment on ${point.title}`} />
          <button className="btn-primary mt-2 !py-1.5 text-sm" disabled={busy || !text.trim()} onClick={send}><Send size={14} /> Post comment</button>
        </div>
      )}
    </li>
  );
}

export function BriefReview({ project }: { project: ProjectDoc }) {
  const { act } = usePortal();
  const notify = useToast();
  const [busy, setBusy] = useState(false);
  const [changes, setChanges] = useState(false);
  const [note, setNote] = useState("");
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const latest = latestVersion(project);

  if (!latest) {
    return (
      <div className="rounded-2xl border border-dashed border-fg/25 p-8 text-center">
        <FileQuestion className="mx-auto text-muted" />
        <p className="mt-3 font-display text-lg font-semibold">No brief to review yet</p>
        <p className="mt-1 text-sm text-muted">{project.freelancerName ? `${project.freelancerName} is still working on it. You'll see it here as soon as it's ready.` : "Once a freelancer picks up your request, their brief will appear here."}</p>
      </div>
    );
  }

  const version = project.versions.find((v) => v.version === (viewing ?? latest.version)) ?? latest;
  const isLatest = version.version === latest.version;
  const confirmed = version.points.filter((p) => p.label === "confirmed");
  const unclear = version.points.filter((p) => p.label === "unclear");
  const missing = version.points.filter((p) => p.label === "missing");
  const pending = isLatest && version.status === "submitted";

  const decide = async (kind: "approve" | "changes") => {
    setBusy(true);
    try {
      if (kind === "approve") await act(project.id, { action: "approve", version: version.version });
      else await act(project.id, { action: "request_changes", version: version.version, note: note.trim() });
      notify(kind === "approve" ? "Brief approved" : "Your change request was sent");
      setChanges(false);
      setConfirmApprove(false);
      setNote("");
    } catch { /* toast shown */ } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-4">
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold">Version {version.version}{isLatest ? " (latest)" : ""}</p>
          <p className="text-sm text-muted">Sent by {version.submittedBy} on {dateLabel(version.createdAt)}</p>
        </div>
        {project.versions.length > 1 && (
          <select className="field !w-auto" aria-label="Choose brief version" value={version.version} onChange={(e) => setViewing(Number(e.target.value))}>
            {[...project.versions].reverse().map((v) => <option key={v.version} value={v.version}>Version {v.version} · {v.status.replace("_", " ")}</option>)}
          </select>
        )}
        {version.status === "approved" && <span className="inline-flex items-center gap-1.5 rounded-full bg-ok/15 px-3 py-1 text-sm font-semibold text-[#1f6a4e]"><BadgeCheck size={16} /> Approved {version.decidedAt ? dateLabel(version.decidedAt) : ""}</span>}
        {version.status === "changes_requested" && <span className="inline-flex items-center gap-1.5 rounded-full bg-miss/10 px-3 py-1 text-sm font-semibold text-[#9c2f28]"><Undo2 size={16} /> Changes requested</span>}
        {version.status === "superseded" && <span className="rounded-full bg-fg/8 px-3 py-1 text-sm font-semibold text-muted">Replaced by a newer version</span>}
      </div>

      {project.approvedVersion !== undefined && latest.version !== project.approvedVersion && latest.status === "submitted" && (
        <p className="flex items-start gap-2 rounded-xl border border-[#b97a00]/40 bg-[#f5c518]/25 px-4 py-3 text-sm"><AlertTriangle size={16} className="mt-0.5 shrink-0" /> You approved version {project.approvedVersion} earlier. Version {latest.version} has changes that need your approval too.</p>
      )}
      {version.changeNote && version.status !== "changes_requested" && <p className="rounded-xl bg-[#f7f2e8] px-4 py-3 text-sm"><span className="font-semibold">Note from {version.submittedBy}:</span> {version.changeNote}</p>}
      {version.status === "changes_requested" && version.changeNote && <p className="rounded-xl bg-miss/10 px-4 py-3 text-sm"><span className="font-semibold">Your request:</span> {version.changeNote}</p>}

      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <section className="glass rounded-2xl p-5 sm:p-7" aria-label="Project brief"><BriefViewer doc={version.doc} /></section>
        <aside className="space-y-3" aria-label="Requirements">
          <Collapse title="Confirmed requirements" count={confirmed.length} defaultOpen><ul className="space-y-2.5">{confirmed.map((p) => <PointRow key={p.id} project={project} point={p} version={version} />)}</ul>{!confirmed.length && <p className="text-sm text-muted">Nothing confirmed yet.</p>}</Collapse>
          <Collapse title="Unclear requirements" count={unclear.length} defaultOpen={unclear.length > 0}><ul className="space-y-2.5">{unclear.map((p) => <PointRow key={p.id} project={project} point={p} version={version} />)}</ul>{!unclear.length && <p className="text-sm text-muted">Nothing unclear.</p>}</Collapse>
          <Collapse title="Missing decisions" count={missing.length}><ul className="space-y-2.5">{missing.map((p) => <PointRow key={p.id} project={project} point={p} version={version} />)}</ul>{!missing.length && <p className="text-sm text-muted">Nothing missing.</p>}</Collapse>
        </aside>
      </div>

      {pending && (
        <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-2xl border-[1.5px] border-[#1c1b19] bg-white p-3.5 shadow-[0_6px_0_#1c1b19]">
          <p className="min-w-[200px] flex-1 text-sm"><span className="font-semibold">Ready for your decision.</span> Approving locks version {version.version}. Later edits become a new version you review again.</p>
          <button className="btn-ghost" onClick={() => setChanges(true)} disabled={busy}><Undo2 size={16} /> Request changes</button>
          <button className="btn-primary" onClick={() => setConfirmApprove(true)} disabled={busy}><CheckCircle2 size={16} /> Approve brief</button>
        </div>
      )}

      <Modal open={changes} onClose={() => setChanges(false)} title="Request changes">
        <p className="text-sm text-muted">Tell {project.freelancerName ?? "your freelancer"} what to change. They&apos;ll update the brief and send you a new version.</p>
        <textarea className="field mt-3 min-h-[120px]" value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: the launch date should be 1 March, and I need a phone number on the contact form." maxLength={1000} aria-label="What should change" />
        <div className="mt-4 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setChanges(false)}>Cancel</button><button className="btn-primary" disabled={busy || note.trim().length < 3} onClick={() => decide("changes")}>Send request</button></div>
      </Modal>
      <Modal open={confirmApprove} onClose={() => setConfirmApprove(false)} title="Approve this brief?">
        <p className="text-sm text-muted">You&apos;re approving version {version.version} of “{project.name}”. Your freelancer will start work from exactly this version, and it can&apos;t be edited afterwards.</p>
        <div className="mt-4 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setConfirmApprove(false)}>Not yet</button><button className="btn-primary" disabled={busy} onClick={() => decide("approve")}>Yes, approve</button></div>
      </Modal>
    </div>
  );
}
