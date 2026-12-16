"use client";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Check, Globe, Layers, Loader2, ShieldCheck, Smartphone, Sparkles, Wand2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { ProjectType } from "@/lib/core/types";
import { SAMPLES } from "@/lib/samples";
import { ImportPanel } from "./ImportPanel";
import { ProcessingViz } from "./ProcessingViz";

export const MAX_CHARS = 6000;

const TYPES: { id: ProjectType; label: string; icon: typeof Globe }[] = [
  { id: "website", label: "Website", icon: Globe },
  { id: "mobile_app", label: "Mobile app", icon: Smartphone },
  { id: "general", label: "General", icon: Layers },
];

const STAGES = ["Scanning for vague terms, dates and budget", "Extracting requirements with Gemini", "Verifying every citation", "Checking for missing decisions"];

interface Props {
  request: string;
  projectType: ProjectType;
  mask: boolean;
  loading: boolean;
  error: string | null;
  onChange: (patch: { request?: string; projectType?: ProjectType; mask?: boolean }) => void;
  onAnalyze: () => void;
  /** Inside the freelancer workspace the privacy note describes saved projects instead of browser-only drafts. */
  portal?: boolean;
  /** Signed-in user name, used to guess which chat participant is the client. */
  myName?: string;
}

export function PasteStep({ request, projectType, mask, loading, error, onChange, onAnalyze, portal, myName }: Props) {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (!loading) return setStage(0);
    setStage(0);
    const id = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 900);
    return () => clearInterval(id);
  }, [loading]);

  const tooLong = request.length > MAX_CHARS;
  const canRun = request.trim().length > 0 && !tooLong && !loading;

  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[1.4fr_0.9fr]">
      <div className="glass glow-border rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-electric">Client request</div>
            <h1 className="mt-1 font-display text-2xl font-semibold text-fg sm:text-3xl">Enter the client&apos;s request</h1>
            <p className="mt-1 text-sm text-muted">Paste the message exactly as received, then select the project type.</p>
          </div>
          <div role="radiogroup" aria-label="Project type" className="flex rounded-full border border-line bg-ink-2 p-1">
            {TYPES.map((t) => (
              <button
                key={t.id}
                role="radio"
                aria-checked={projectType === t.id}
                onClick={() => onChange({ projectType: t.id })}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition ${
                  projectType === t.id ? "bg-electric text-white shadow-sm" : "text-muted hover:text-fg"
                }`}
              >
                <t.icon size={15} /> {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <ImportPanel myName={myName} onUse={(t) => onChange({ request: (request.trim() ? `${request.trim()}\n${t}` : t).slice(0, MAX_CHARS + 200) })} />
        </div>

        <label htmlFor="request" className="sr-only">
          Client request
        </label>
        <textarea
          id="request"
          value={request}
          onChange={(e) => onChange({ request: e.target.value })}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && canRun) onAnalyze();
          }}
          placeholder="For example: Hi, we need a modern website for our bakery quickly. It should show our menu and have a contact form…"
          className="field mt-4 h-64 resize-y font-sans text-[15px] leading-relaxed sm:h-72"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={mask} onChange={(e) => onChange({ mask: e.target.checked })} className="h-4 w-4 accent-[#1a73e8]" />
            Remove phone numbers and email addresses before analysis
          </label>
          <span className={tooLong ? "text-miss" : ""}>
            {request.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
          </span>
        </div>

        <AnimatePresence>
          {error && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 flex items-start gap-2 rounded-xl border border-miss/30 bg-miss/10 p-3 text-sm text-miss" role="alert">
              <AlertCircle size={18} className="mt-0.5 shrink-0" /> {error}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button onClick={onAnalyze} disabled={!canRun} className="btn-primary">
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Wand2 size={18} />}
            {loading ? "Analysing…" : "Analyse request"}
          </button>
          <span className="hidden text-xs text-muted sm:inline">or press Ctrl + Enter</span>
          {request && !loading && (
            <button className="btn-ghost ml-auto" onClick={() => onChange({ request: "" })}>
              Clear
            </button>
          )}
        </div>

        <AnimatePresence>
          {loading && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-5 grid items-center gap-5 overflow-hidden rounded-xl border border-line bg-ink/40 p-4 sm:grid-cols-[auto_1fr]">
            <ProcessingViz stage={stage} />
            <ol className="space-y-2">
              {STAGES.map((s, i) => (
                <li key={s} className={`flex items-center gap-2 text-sm ${i <= stage ? "text-fg" : "text-muted/60"}`}>
                  {i < stage ? <Check size={16} className="text-ok" /> : i === stage ? <Loader2 size={16} className="animate-spin text-electric" /> : <span className="h-4 w-4 rounded-full border border-line" />}
                  {s}
                </li>
              ))}
            </ol>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <aside className="space-y-4">
        <div className="glass rounded-2xl p-5">
          <div className="flex items-center gap-2 font-semibold text-fg">
            <Sparkles size={17} className="text-electric" /> Sample requests
          </div>
          <p className="mt-1 text-sm text-muted">Realistic examples of requests received by email, WhatsApp and social media.</p>
          <div className="mt-4 grid gap-2">
            {SAMPLES.map((s) => (
              <button
                key={s.id}
                onClick={() => onChange({ request: s.text, projectType: s.type })}
                className="group rounded-xl border border-line bg-panel p-3 text-left transition hover:border-electric/30 hover:bg-electric/5"
              >
                <div className="flex items-center justify-between text-sm font-medium text-fg">
                  {s.label}
                  <span className="chip chip-neutral">{s.type.replace("_", " ")}</span>
                </div>
                <div className="mt-1 line-clamp-2 text-xs text-muted">{s.text}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="glass rounded-2xl p-5 text-sm text-muted">
          <div className="flex items-center gap-2 font-semibold text-fg">
            <ShieldCheck size={17} className="text-ok" /> Privacy
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {portal ? (
              <li>The analysis is saved to a project only when you choose to create one.</li>
            ) : (
              <li>No account or database is required. Drafts are stored only in this browser.</li>
            )}
            <li>Only the request text is sent for analysis, and it is treated strictly as data.</li>
            <li>Nothing is sent to your client unless you choose to share it.</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
