"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Point, ProjectType, Question, Review } from "@/lib/core/types";
import { buildReview } from "@/lib/core/pipeline";
import { briefTitle, buildBriefHtml, rankQuestions } from "@/lib/core/brief";
import { maskContacts } from "@/lib/core/mask";
import type { PMNode } from "@/lib/core/export";
import { SAMPLES } from "@/lib/samples";
import { HANDOFF_KEY, loadCurrent, newSession, saveSession, type Session, type Step } from "@/lib/studio/session";
import { Logo } from "@/components/ui/Logo";
import { PasteStep } from "./PasteStep";
import { ReviewStep } from "./ReviewStep";
import { BriefStep } from "./BriefStep";
import { DraftsMenu } from "./DraftsMenu";
import { ToastProvider, useToast } from "./Toast";

const STEPS: { id: Step; label: string }[] = [
  { id: "paste", label: "Request" },
  { id: "review", label: "Review" },
  { id: "brief", label: "Brief" },
];

export function Studio() {
  return (
    <ToastProvider>
      <StudioInner />
    </ToastProvider>
  );
}

/** A request passed from the landing-page demo, if any. */
function readHandoff(): { request: string; projectType: ProjectType } | null {
  try {
    const raw = sessionStorage.getItem(HANDOFF_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(HANDOFF_KEY);
    const v = JSON.parse(raw);
    const types: ProjectType[] = ["website", "mobile_app", "general"];
    if (typeof v?.request !== "string" || !types.includes(v.projectType)) return null;
    return { request: v.request.slice(0, 6000), projectType: v.projectType };
  } catch {
    return null;
  }
}

function StudioInner() {
  const notify = useToast();
  const params = useSearchParams();
  const [session, setSession] = useState<Session>(() => newSession());
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Restore the last draft, or load a sample from ?sample= (once, on first load).
  const sampleId = params.get("sample");
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    const sample = SAMPLES.find((s) => s.id === sampleId);
    const handoff = readHandoff();
    if (sample) {
      setSession({ ...newSession(), request: sample.text, projectType: sample.type });
      window.history.replaceState(null, "", "/studio");
    } else if (handoff) {
      setSession({ ...newSession(), request: handoff.request, projectType: handoff.projectType });
    } else {
      const current = loadCurrent();
      if (current) setSession(current);
    }
    setReady(true);
  }, [sampleId]);

  // Autosave to this browser only.
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => saveSession(session), 400);
    return () => clearTimeout(t);
  }, [session, ready]);

  const patch = useCallback((p: Partial<Session>) => setSession((s) => ({ ...s, ...p, updatedAt: Date.now() })), []);

  const analyze = async () => {
    setError(null);
    setLoading(true);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let review: Review | null = null;
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: session.request, projectType: session.projectType, mask: session.mask }),
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => null);
      if (res.status === 400 || res.status === 429 || res.status === 413) {
        setError(data?.error ?? "Please check the request and try again.");
        return;
      }
      if (!res.ok || !data?.review) throw new Error("server");
      review = data.review as Review;
      if (data.masked) notify(`${data.masked} contact detail${data.masked === 1 ? " was" : "s were"} hidden before analysis`);
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      // Offline fallback: the rule engine runs in the browser too.
      const text = session.mask ? maskContacts(session.request).text : session.request;
      review = buildReview(text.trim(), session.projectType, undefined, "The analysis service could not be reached, so the rule-based scan was run in your browser.");
    } finally {
      setLoading(false);
    }
    if (review) {
      patch({ review, step: "review", brief: undefined, questions: undefined });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const generate = () => {
    if (!session.review) return;
    if (session.brief && !window.confirm("This will replace your edited brief and questions with a new draft based on the current review. Continue?")) {
      patch({ step: "brief" });
      return;
    }
    const review = session.review;
    patch({
      step: "brief",
      brief: { html: buildBriefHtml(review), version: (session.brief?.version ?? 0) + 1, title: briefTitle(review) },
      questions: rankQuestions(review.points, review.projectType),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const setPoints = (points: Point[]) => session.review && patch({ review: { ...session.review, points } });
  const setDoc = useCallback(
    (doc: PMNode) => setSession((s) => (s.brief ? { ...s, brief: { ...s.brief, doc }, updatedAt: Date.now() } : s)),
    []
  );
  const setQuestions = (questions: Question[]) => patch({ questions });

  const canGo = (step: Step) => step === "paste" || (step === "review" && !!session.review) || (step === "brief" && !!session.brief);
  const stepIndex = STEPS.findIndex((s) => s.id === session.step);

  return (
    <div className="bg-aurora min-h-dvh">
      <header className="no-print fixed inset-x-0 top-0 z-40 border-b border-line bg-ink/75 backdrop-blur-md">
        <div className="mx-auto flex h-[60px] max-w-7xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
          <Link href="/" aria-label="BriefReady home">
            <span className="hidden sm:block"><Logo /></span>
            <span className="sm:hidden"><Logo compact /></span>
          </Link>
          <nav aria-label="Steps" className="mx-auto flex items-center gap-1 sm:gap-2">
            {STEPS.map((s, i) => (
              <button
                key={s.id}
                disabled={!canGo(s.id)}
                onClick={() => patch({ step: s.id })}
                aria-current={session.step === s.id ? "step" : undefined}
                className={`flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium transition sm:px-3 sm:text-sm ${
                  session.step === s.id ? "bg-[var(--color-accent)]/40 text-fg" : "text-muted hover:text-fg disabled:opacity-40 disabled:hover:text-muted"
                }`}
              >
                <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] ${i < stepIndex ? "bg-ok/15 text-ok" : i === stepIndex ? "bg-electric text-[#fffdf7]" : "border border-line"}`}>
                  {i < stepIndex ? <Check size={12} /> : i + 1}
                </span>
                <span className={session.step === s.id ? "" : "hidden sm:inline"}>{s.label}</span>
              </button>
            ))}
          </nav>
          <DraftsMenu currentId={session.id} onOpen={(s) => { setSession(s); setError(null); }} />
          <button
            className="btn-ghost !py-1.5 text-sm"
            onClick={() => {
              setSession(newSession());
              setError(null);
            }}
          >
            <Plus size={15} /> <span className="hidden sm:inline">New brief</span>
          </button>
        </div>
      </header>

      <main className="px-3 pb-16 pt-[84px] sm:px-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={session.step + session.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            {session.step === "paste" && (
              <PasteStep
                request={session.request}
                projectType={session.projectType}
                mask={session.mask}
                loading={loading}
                error={error}
                onChange={(p) => {
                  setError(null);
                  patch(p);
                }}
                onAnalyze={analyze}
              />
            )}
            {session.step === "review" && session.review && (
              <ReviewStep review={session.review} onPoints={setPoints} onGenerate={generate} onBack={() => patch({ step: "paste" })} />
            )}
            {session.step === "brief" && session.brief && session.questions && (
              <BriefStep
                session={session as Session & { brief: NonNullable<Session["brief"]>; questions: Question[] }}
                onDoc={setDoc}
                onQuestions={setQuestions}
                onResetQuestions={() => session.review && patch({ questions: rankQuestions(session.review.points, session.review.projectType) })}
                onRegenerate={generate}
                onBack={() => patch({ step: "review" })}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
