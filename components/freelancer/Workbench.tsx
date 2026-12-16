"use client";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Loader2, Save } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { BriefStep } from "@/components/studio/BriefStep";
import { PasteStep } from "@/components/studio/PasteStep";
import { ReviewStep } from "@/components/studio/ReviewStep";
import { useToast } from "@/components/studio/Toast";
import { usePortal } from "@/components/portal/PortalProvider";
import { Field, Modal, PageHeader } from "@/components/portal/ui";
import { briefTitle, buildBriefHtml, rankQuestions } from "@/lib/core/brief";
import type { PMNode } from "@/lib/core/export";
import type { Point, Question } from "@/lib/core/types";
import { analyzeRequest } from "@/lib/portal/analyze";
import { newSession, type Session, type Step } from "@/lib/studio/session";

const STEPS: { id: Step; label: string }[] = [{ id: "paste", label: "Request" }, { id: "review", label: "Review" }, { id: "brief", label: "Brief" }];

/** The existing analyse → review → brief flow, with a "save as project" step at the end. */
export function Workbench() {
  const { create, act, user } = usePortal();
  const notify = useToast();
  const router = useRouter();
  const [session, setSession] = useState<Session>(() => newSession());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [meta, setMeta] = useState({ name: "", clientEmail: "", deadline: "", budget: "" });
  const abort = useRef<AbortController | null>(null);

  const patch = useCallback((p: Partial<Session>) => setSession((s) => ({ ...s, ...p, updatedAt: Date.now() })), []);

  const analyze = async () => {
    setError(null);
    setLoading(true);
    abort.current?.abort();
    const ctrl = (abort.current = new AbortController());
    const res = await analyzeRequest(session.request, session.projectType, session.mask, ctrl.signal);
    setLoading(false);
    if (res.error) return setError(res.error);
    if (res.review) {
      if (res.masked) notify(`${res.masked} contact detail${res.masked === 1 ? " was" : "s were"} hidden before analysis`);
      patch({ review: res.review, step: "review", brief: undefined, questions: undefined });
    }
  };

  const generate = () => {
    if (!session.review) return;
    if (session.brief && !window.confirm("This replaces your edited brief and questions with a new draft based on the current review. Continue?")) return patch({ step: "brief" });
    const review = session.review;
    patch({ step: "brief", brief: { html: buildBriefHtml(review), version: (session.brief?.version ?? 0) + 1, title: briefTitle(review) }, questions: rankQuestions(review.points, review.projectType) });
  };

  const setDoc = useCallback((doc: PMNode) => setSession((s) => (s.brief ? { ...s, brief: { ...s.brief, doc }, updatedAt: Date.now() } : s)), []);
  const stepIndex = STEPS.findIndex((s) => s.id === session.step);
  const canGo = (s: Step) => s === "paste" || (s === "review" && !!session.review) || (s === "brief" && !!session.brief);

  const openSave = () => {
    setMeta((m) => ({ ...m, name: m.name || (session.review ? briefTitle(session.review) : "") }));
    setSaveOpen(true);
  };

  const save = async () => {
    if (!session.review) return;
    setSaving(true);
    try {
      const project = await create({
        name: meta.name.trim(),
        type: session.projectType,
        description: session.review.request,
        deadline: meta.deadline.trim() || undefined,
        budget: meta.budget.trim() || undefined,
        clientEmail: meta.clientEmail.trim() || undefined,
        review: session.review,
      });
      if (session.brief?.doc) await act(project.id, { action: "save_draft", title: session.brief.title || meta.name.trim(), doc: session.brief.doc }, true);
      const qs = (session.questions ?? []).filter((q: Question) => q.text.trim());
      if (qs.length) {
        await act(project.id, { action: "question", op: "add_many", items: qs.slice(0, 20).map((q) => ({ text: q.text.trim().slice(0, 500), requirement: session.review!.points.find((p: Point) => p.question === q.text)?.title })) }, true);
      }
      notify("Project created");
      router.push(`/freelancer/projects/${project.id}`);
    } catch (e) {
      notify((e as Error).message, "warn");
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="Create New Brief" subtitle="Paste what the client sent. BriefReady separates what's confirmed from what's vague or missing, quotes the client's own words, and drafts the brief and the questions to ask." />
      <nav aria-label="Steps" className="mb-6 flex flex-wrap items-center gap-2">
        {STEPS.map((s, i) => (
          <button key={s.id} disabled={!canGo(s.id)} onClick={() => patch({ step: s.id })} aria-current={session.step === s.id ? "step" : undefined} className={`flex items-center gap-2 rounded-full border-[1.5px] px-3.5 py-1.5 text-sm font-semibold transition disabled:opacity-50 ${session.step === s.id ? "border-[#1c1b19] bg-[var(--color-accent)]" : "border-fg/20 bg-white text-muted hover:text-fg"}`}>
            <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] ${i < stepIndex ? "bg-ok text-white" : "bg-fg/10"}`}>{i < stepIndex ? <Check size={12} /> : i + 1}</span>
            {s.label}
          </button>
        ))}
        {session.review && <button className="btn-primary ml-auto !py-2 text-sm" onClick={openSave}><Save size={16} /> Save as project</button>}
      </nav>

      <AnimatePresence mode="wait">
        <motion.div key={session.step} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
          {session.step === "paste" && <PasteStep portal myName={user.name} request={session.request} projectType={session.projectType} mask={session.mask} loading={loading} error={error} onChange={(p) => { setError(null); patch(p); }} onAnalyze={analyze} />}
          {session.step === "review" && session.review && <ReviewStep review={session.review} onPoints={(points) => patch({ review: { ...session.review!, points } })} onGenerate={generate} onBack={() => patch({ step: "paste" })} />}
          {session.step === "brief" && session.brief && session.questions && (
            <BriefStep
              session={session as Session & { brief: NonNullable<Session["brief"]>; questions: Question[] }}
              onDoc={setDoc}
              onQuestions={(questions) => patch({ questions })}
              onResetQuestions={() => session.review && patch({ questions: rankQuestions(session.review.points, session.review.projectType) })}
              onRegenerate={generate}
              onBack={() => patch({ step: "review" })}
            />
          )}
        </motion.div>
      </AnimatePresence>

      <Modal open={saveOpen} onClose={() => !saving && setSaveOpen(false)} title="Save as a project" wide>
        <p className="text-sm text-muted">This creates a project in your workspace with the analysis, brief and questions. The client sees nothing until you invite them and send a brief.</p>
        <div className="mt-4 space-y-4">
          <Field label="Project name"><input className="field" value={meta.name} onChange={(e) => setMeta({ ...meta, name: e.target.value })} maxLength={120} /></Field>
          <Field label="Client email" hint="Optional. Used as a reminder of who to invite. You'll get an invitation link after saving."><input type="email" className="field" value={meta.clientEmail} onChange={(e) => setMeta({ ...meta, clientEmail: e.target.value })} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Deadline"><input className="field" value={meta.deadline} onChange={(e) => setMeta({ ...meta, deadline: e.target.value })} maxLength={40} placeholder="Optional" /></Field>
            <Field label="Budget"><input className="field" value={meta.budget} onChange={(e) => setMeta({ ...meta, budget: e.target.value })} maxLength={60} placeholder="Optional" /></Field>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setSaveOpen(false)} disabled={saving}>Cancel</button><button className="btn-primary" disabled={saving || meta.name.trim().length < 2} onClick={save}>{saving ? <><Loader2 size={16} className="animate-spin" /> Saving…</> : "Create project"}</button></div>
      </Modal>
    </div>
  );
}
