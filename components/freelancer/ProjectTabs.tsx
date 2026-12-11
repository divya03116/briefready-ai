"use client";
import { ClipboardCopy, Copy, Download, Link2, Loader2, Mail, Send, Wand2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BriefEditor } from "@/components/studio/BriefEditor";
import { ReviewStep } from "@/components/studio/ReviewStep";
import { useToast } from "@/components/studio/Toast";
import { usePortal } from "@/components/portal/PortalProvider";
import { ActivityFeed } from "@/components/portal/ActivityFeed";
import { FileList, UploadButton } from "@/components/portal/Files";
import { Card, Field, Modal } from "@/components/portal/ui";
import { buildBriefHtml } from "@/lib/core/brief";
import { docToMarkdown, type PMNode } from "@/lib/core/export";
import type { Point, Review } from "@/lib/core/types";
import { PROJECT_TYPE_LABEL } from "@/lib/core/types";
import { ago, dateLabel } from "@/lib/portal/api";
import { analyzeRequest } from "@/lib/portal/analyze";
import { reviewToDoc } from "@/lib/portal/briefDoc";
import { latestVersion, type ProjectDoc } from "@/lib/portal/types";
import { copyText, downloadFile, slugify } from "@/lib/studio/clipboard";

/* ---------- Overview ---------- */

export function OverviewTab({ project }: { project: ProjectDoc }) {
  const { act } = usePortal();
  const notify = useToast();
  const [form, setForm] = useState({ name: project.name, deadline: project.deadline ?? "", budget: project.budget ?? "" });
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState(project.clientEmail ?? "");
  const [link, setLink] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);

  const save = async () => {
    setSaving(true);
    try { await act(project.id, { action: "update_meta", name: form.name, deadline: form.deadline, budget: form.budget }); notify("Project details saved"); } catch { /* toast */ } finally { setSaving(false); }
  };
  const invite = async () => {
    setInviting(true);
    try {
      const res = await act<{ invitePath: string }>(project.id, { action: "create_invite", email: email.trim() || undefined });
      setLink(`${window.location.origin}${res.invitePath}`);
    } catch { /* toast */ } finally { setInviting(false); }
  };
  const approved = project.approvedVersion !== undefined;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
      <div className="space-y-5">
        <Card>
          <h2 className="font-display text-lg font-semibold">Project details</h2>
          <div className="mt-4 space-y-4">
            <Field label="Name"><input className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={120} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Deadline"><input className="field" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} maxLength={40} /></Field>
              <Field label="Budget"><input className="field" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} maxLength={60} /></Field>
            </div>
            <Field label="Status" hint={approved ? undefined : "Work can start once the client approves a brief."}>
              <select className="field" value={project.status === "drafting" || project.status === "in_progress" || project.status === "completed" ? project.status : ""} disabled={!approved} onChange={(e) => act(project.id, { action: "update_meta", status: e.target.value as "drafting" | "in_progress" | "completed" }).then(() => notify("Status updated")).catch(() => {})}>
                {!["drafting", "in_progress", "completed"].includes(project.status) && <option value="">{project.status.replace("_", " ")}</option>}
                <option value="drafting">Drafting brief</option>
                <option value="in_progress">In progress</option>
                <option value="completed">Completed</option>
              </select>
            </Field>
            <button className="btn-primary" disabled={saving || form.name.trim().length < 2} onClick={save}>{saving && <Loader2 size={15} className="animate-spin" />} Save details</button>
          </div>
        </Card>
        <Card>
          <h2 className="font-display text-lg font-semibold">Original request</h2>
          <p className="mt-1 text-xs text-muted">{PROJECT_TYPE_LABEL[project.type]}{project.createdBy !== project.freelancerId ? " · written by the client" : ""}</p>
          <p className="mt-3 whitespace-pre-wrap text-sm">{project.request}</p>
        </Card>
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-lg font-semibold">Files</h2><UploadButton projectId={project.id} /></div>
          <div className="mt-3">{project.files.length ? <FileList project={project} /> : <p className="text-sm text-muted">No files attached.</p>}</div>
        </Card>
      </div>
      <div className="space-y-5">
        <Card>
          <h2 className="font-display text-lg font-semibold">Client</h2>
          {project.clientId ? (
            <div className="mt-3 text-sm"><p className="font-semibold">{project.clientName}</p>{project.clientEmail && !project.clientEmail.endsWith(".invalid") && <p className="flex items-center gap-1.5 text-muted"><Mail size={14} /> {project.clientEmail}</p>}<p className="mt-2 text-muted">They can see the briefs you send, answer your questions and approve.</p></div>
          ) : (
            <div className="mt-3">
              <p className="text-sm text-muted">No client is attached yet. Create an invitation link and send it to them. They sign in (or sign up) as a client and join this project.</p>
              <div className="mt-3"><Field label="Client email (optional)"><input type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="client@example.com" /></Field></div>
              <button className="btn-primary mt-3" onClick={invite} disabled={inviting}>{inviting ? <Loader2 size={15} className="animate-spin" /> : <Link2 size={15} />} Create invitation link</button>
              {link && (
                <div className="mt-3 rounded-xl border border-line bg-[#f7f2e8] p-3">
                  <p className="break-all font-mono text-xs">{link}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button className="btn-ghost !py-1.5 text-xs" onClick={async () => notify((await copyText(link)) ? "Link copied" : "Copy failed", "ok")}><Copy size={13} /> Copy link</button>
                    {email.trim() && <a className="btn-ghost !py-1.5 text-xs" href={`mailto:${email.trim()}?subject=${encodeURIComponent(`Project invitation: ${project.name}`)}&body=${encodeURIComponent(`Hi,\n\nI've started a brief for "${project.name}". Join the project here to review it and answer a few questions:\n${link}\n`)}`}><Mail size={13} /> Open in email</a>}
                  </div>
                  <p className="mt-2 text-xs text-muted">Valid for 14 days, and works once.</p>
                </div>
              )}
            </div>
          )}
        </Card>
        <Card><h2 className="mb-3 font-display text-lg font-semibold">Activity</h2><ActivityFeed items={project.activity.slice(0, 12)} /></Card>
      </div>
    </div>
  );
}

/* ---------- Requirements ---------- */

export function RequirementsTab({ project, onOpenBrief, onBack }: { project: ProjectDoc; onOpenBrief: () => void; onBack: () => void }) {
  const { act } = usePortal();
  const notify = useToast();
  const [review, setReview] = useState<Review | undefined>(project.review);
  const [analysing, setAnalysing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(review);
  latest.current = review;

  useEffect(() => () => clearTimeout(timer.current), []);

  const persist = useCallback((r: Review) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => act(project.id, { action: "save_analysis", review: r }, true).catch(() => notify("Could not save your changes. Check your connection.", "warn")), 900);
  }, [act, project.id, notify]);

  const run = async () => {
    setAnalysing(true);
    setError(null);
    const res = await analyzeRequest(project.request, project.type, false);
    setAnalysing(false);
    if (res.error) return setError(res.error);
    if (res.review) { setReview(res.review); await act(project.id, { action: "save_analysis", review: res.review }).catch(() => {}); notify("Analysis saved"); }
  };

  const comments = project.comments;

  if (!review) {
    return (
      <Card className="text-center">
        <Wand2 className="mx-auto text-muted" />
        <h2 className="mt-3 font-display text-xl font-semibold">This request hasn&apos;t been analysed yet</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted">BriefReady will read the request, quote what the client actually said and list what&apos;s unclear or missing.</p>
        {error && <p role="alert" className="mx-auto mt-3 max-w-md rounded-xl border border-miss/40 bg-miss/10 px-3 py-2 text-sm text-[#9c2f28]">{error}</p>}
        <button className="btn-primary mt-4" disabled={analysing} onClick={run}>{analysing ? <><Loader2 size={16} className="animate-spin" /> Analysing…</> : <><Wand2 size={16} /> Analyse request</>}</button>
      </Card>
    );
  }

  return (
    <div>
      {comments.length > 0 && (
        <Card className="mb-4">
          <h2 className="font-display text-lg font-semibold">Client comments</h2>
          <ul className="mt-3 space-y-2">{comments.slice().reverse().map((c) => <li key={c.id} className="rounded-xl bg-[#f7f2e8] px-3.5 py-2.5 text-sm"><span className="font-semibold">{c.authorName}</span> on <span className="font-semibold">{c.target}</span> <span className="text-xs text-muted">· v{c.version} · {ago(c.createdAt)}</span><p className="mt-0.5">{c.text}</p></li>)}</ul>
        </Card>
      )}
      <div className="mb-3 flex flex-wrap gap-2">
        <button className="btn-ghost text-sm" disabled={analysing} onClick={() => { if (window.confirm("Run the analysis again? Your edits to the points will be replaced.")) void run(); }}>{analysing ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />} Re-run analysis</button>
        <span className="self-center text-xs text-muted">Changes to points save automatically.</span>
      </div>
      <ReviewStep
        review={review}
        onPoints={(points: Point[]) => { const next = { ...review, points }; setReview(next); persist(next); }}
        onGenerate={() => {
          const r = latest.current!;
          if (project.draft?.doc && !window.confirm("This replaces your current draft brief with a new one built from the confirmed points. Continue?")) return onOpenBrief();
          act(project.id, { action: "save_analysis", review: r }, true)
            .then(() => act(project.id, { action: "save_draft", title: r.projectTitle || project.name, doc: reviewToDoc(r, r.projectTitle || project.name) }))
            .then(() => { notify("Draft brief rebuilt from the review"); onOpenBrief(); })
            .catch(() => {});
        }}
        onBack={onBack}
      />
    </div>
  );
}

/* ---------- Brief ---------- */

export function BriefTab({ project }: { project: ProjectDoc }) {
  const { act } = usePortal();
  const notify = useToast();
  const [title, setTitle] = useState(project.draft?.title ?? project.name);
  const docRef = useRef<PMNode | undefined>(project.draft?.doc);
  const dirty = useRef(false);
  const ready = useRef(false); // the editor reports its initial content once; that is not an edit
  const [saved, setSaved] = useState<"saved" | "saving" | "unsaved">("saved");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [sendOpen, setSendOpen] = useState(false);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const latest = latestVersion(project);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (!docRef.current || !dirty.current) return;
    setSaved("saving");
    try { await act(project.id, { action: "save_draft", title: title.trim() || project.name, doc: docRef.current }, true); dirty.current = false; setSaved("saved"); } catch { setSaved("unsaved"); throw new Error("save failed"); }
  }, [act, project.id, project.name, title]);

  const schedule = useCallback(() => {
    dirty.current = true;
    setSaved("unsaved");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { flush().catch(() => {}); }, 1000);
  }, [flush]);

  useEffect(() => () => clearTimeout(timer.current), []);
  // Save when leaving the tab.
  useEffect(() => () => { if (dirty.current && docRef.current) void act(project.id, { action: "save_draft", title: title.trim() || project.name, doc: docRef.current }, true).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async () => {
    setSending(true);
    try {
      await flush();
      await act(project.id, { action: "submit_brief", note: note.trim() || undefined });
      notify("Brief sent to the client");
      setSendOpen(false);
      setNote("");
    } catch { /* toast */ } finally { setSending(false); }
  };

  if (!project.draft?.doc && !project.review) {
    return <Card className="text-center"><p className="font-display text-lg font-semibold">No brief yet</p><p className="mx-auto mt-1 max-w-md text-sm text-muted">Analyse the request on the Requirements tab first. The brief is built from the points you confirm.</p></Card>;
  }
  const initial: PMNode | string = project.draft?.doc ?? buildBriefHtml(project.review!);
  const md = () => (docRef.current ? docToMarkdown(docRef.current) : "");

  return (
    <div className="space-y-4">
      {latest?.status === "submitted" && <p className="rounded-xl border border-[#b97a00]/40 bg-[#f5c518]/25 px-4 py-3 text-sm">Version {latest.version} is with the client for review. Edits you make below are saved as a draft and won&apos;t change it.</p>}
      {latest?.status === "changes_requested" && <p className="rounded-xl border border-miss/40 bg-miss/10 px-4 py-3 text-sm"><span className="font-semibold">{project.clientName} asked for changes to version {latest.version}:</span> {latest.changeNote}</p>}
      {project.approvedVersion !== undefined && <p className="rounded-xl border border-ok/40 bg-ok/10 px-4 py-3 text-sm text-[#1f6a4e]">Version {project.approvedVersion} is approved and locked. Anything you change here becomes a new version the client has to approve again.</p>}

      <div className="flex flex-wrap items-center gap-3">
        <input className="field !w-auto min-w-[240px] flex-1 font-display text-lg font-semibold" value={title} onChange={(e) => { setTitle(e.target.value); schedule(); }} aria-label="Brief title" maxLength={160} />
        <span className="text-xs text-muted" role="status">{saved === "saved" ? "Draft saved" : saved === "saving" ? "Saving…" : "Unsaved changes"}</span>
        <button className="btn-ghost text-sm" onClick={async () => notify((await copyText(md())) ? "Markdown copied" : "Copy failed", "ok")}><ClipboardCopy size={15} /> Copy</button>
        <button className="btn-ghost text-sm" onClick={() => { downloadFile(`${slugify(title)}-brief.md`, md()); notify("Markdown downloaded"); }}><Download size={15} /> .md</button>
        <button className="btn-primary" onClick={() => setSendOpen(true)} disabled={!project.clientId || !project.review}><Send size={16} /> Send to client</button>
      </div>
      {!project.clientId && <p className="text-sm text-[#8a5a00]">Invite the client from the Overview tab before sending the brief.</p>}

      <section className="glass overflow-hidden rounded-2xl"><BriefEditor key={project.draft?.doc ? "doc" : "html"} initial={initial} onChange={(d) => { docRef.current = d; if (ready.current) schedule(); ready.current = true; }} /></section>

      {project.versions.length > 0 && (
        <Card>
          <h2 className="font-display text-lg font-semibold">Versions sent to the client</h2>
          <ul className="mt-3 divide-y divide-line text-sm">
            {[...project.versions].reverse().map((v) => (
              <li key={v.version} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="font-semibold">Version {v.version}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${v.status === "approved" ? "bg-ok/15 text-[#1f6a4e]" : v.status === "changes_requested" ? "bg-miss/10 text-[#9c2f28]" : v.status === "submitted" ? "bg-[#f5c518]/40 text-[#6b5200]" : "bg-fg/8 text-muted"}`}>{v.status === "submitted" ? "Waiting for client" : v.status.replace("_", " ")}</span>
                <span className="text-muted">sent {dateLabel(v.createdAt)}{v.decidedAt ? ` · decided ${dateLabel(v.decidedAt)} by ${v.decidedBy}` : ""}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Modal open={sendOpen} onClose={() => !sending && setSendOpen(false)} title="Send brief to the client">
        <p className="text-sm text-muted">{project.clientName} will see this as version {(latest?.version ?? 0) + 1}, with the confirmed, unclear and missing requirements. Your questions are sent separately.</p>
        <textarea className="field mt-3 min-h-[90px]" placeholder="Optional note, e.g. what changed since the last version" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} aria-label="Note for the client" />
        <div className="mt-4 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setSendOpen(false)} disabled={sending}>Cancel</button><button className="btn-primary" onClick={send} disabled={sending}>{sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Send brief</button></div>
      </Modal>
    </div>
  );
}
