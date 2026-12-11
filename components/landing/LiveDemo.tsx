"use client";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Globe, Layers, Play, ShieldCheck, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { rankQuestions } from "@/lib/core/brief";
import { buildReview, countLabels } from "@/lib/core/pipeline";
import type { Label, ProjectType, Review } from "@/lib/core/types";
import { SAMPLES } from "@/lib/samples";
import { HighlightedRequest } from "@/components/studio/HighlightedRequest";

import { HANDOFF_KEY } from "@/lib/studio/session";

const TYPES: { id: ProjectType; label: string; icon: typeof Globe }[] = [
  { id: "website", label: "Website", icon: Globe },
  { id: "mobile_app", label: "Mobile app", icon: Smartphone },
  { id: "general", label: "General", icon: Layers },
];
const CHIP: Record<Label, string> = { confirmed: "chip-confirmed", unclear: "chip-unclear", missing: "chip-missing" };
const NAME: Record<Label, string> = { confirmed: "Confirmed", unclear: "Unclear", missing: "Missing" };
type Filter = "all" | Label;

/**
 * A working copy of the studio's review step. It runs the same rule engine,
 * quote checks and checklist as the studio, in the browser. The studio adds Gemini.
 */
export function LiveDemo() {
  const router = useRouter();
  const [text, setText] = useState(SAMPLES[0].text);
  const [type, setType] = useState<ProjectType>(SAMPLES[0].type);
  const [review, setReview] = useState<Review | null>(null);
  const [scanning, setScanning] = useState(false);
  const [tab, setTab] = useState<"points" | "questions">("points");
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string | null>(null);

  const counts = review ? countLabels(review.points) : null;
  const questions = useMemo(() => (review ? rankQuestions(review.points, review.projectType) : []), [review]);
  const shown = review ? review.points.filter((p) => filter === "all" || p.label === filter) : [];

  const run = () => {
    if (!text.trim()) return;
    setScanning(true);
    setSelected(null);
    setFilter("all");
    setTab("points");
    const result = buildReview(text.trim(), type);
    // The scan itself is instant; the short pause lets the result arrive visibly.
    setTimeout(() => {
      setReview(result);
      setScanning(false);
    }, 650);
  };

  const continueInStudio = () => {
    sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({ request: text, projectType: type }));
    router.push("/studio");
  };

  return (
    <section id="demo" className="relative py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="max-w-xl font-display text-3xl font-semibold leading-tight sm:text-5xl">Try the review step right here</h2>
          <p className="max-w-sm text-muted">
            This is the real rule engine and quote check, running in your browser. Edit the message or pick another sample, then run it.
          </p>
        </div>

        <div className="glass glow-border mt-12 overflow-hidden rounded-[1.75rem]">
          {/* Window bar */}
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <span className="flex gap-1.5" aria-hidden>
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]/80" />
            </span>
            <span className="text-xs text-muted">BriefReady studio, review</span>
            <span className="ml-auto hidden items-center gap-1.5 text-xs text-muted sm:flex">
              <ShieldCheck size={13} className="text-ok" /> Rule-based scan, in your browser
            </span>
          </div>

          <div className="grid lg:grid-cols-[1fr_1.05fr]">
            {/* Request */}
            <div className="border-b border-line p-5 sm:p-6 lg:border-b-0 lg:border-r">
              <div className="flex flex-wrap items-center gap-2">
                <div role="radiogroup" aria-label="Project type" className="flex rounded-full border border-line bg-ink/60 p-1">
                  {TYPES.map((t) => (
                    <button
                      key={t.id}
                      role="radio"
                      aria-checked={type === t.id}
                      onClick={() => setType(t.id)}
                      className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium transition ${type === t.id ? "bg-fg text-ink" : "text-muted hover:text-fg"}`}
                    >
                      <t.icon size={13} /> {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {SAMPLES.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      setText(s.text);
                      setType(s.type);
                      setReview(null);
                    }}
                    className={`rounded-full border px-2.5 py-1 text-xs transition ${text === s.text ? "border-violet/60 bg-violet/15 text-fg" : "border-line text-muted hover:text-fg"}`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="relative mt-4 min-h-[220px] overflow-hidden rounded-2xl border border-line bg-ink/50 p-4">
                {review && !scanning ? (
                  <HighlightedRequest text={review.request} points={review.points} selectedId={selected} onSelect={setSelected} />
                ) : (
                  <textarea
                    aria-label="Client request"
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                      setReview(null);
                    }}
                    maxLength={1500}
                    className="h-[190px] w-full resize-none bg-transparent text-[16px] leading-[1.9] text-fg outline-none"
                  />
                )}
                {scanning && (
                  <motion.div
                    className="pointer-events-none absolute inset-x-0 h-16 bg-gradient-to-b from-transparent via-violet/25 to-transparent"
                    initial={{ top: "-20%" }}
                    animate={{ top: "100%" }}
                    transition={{ duration: 0.65, ease: "easeInOut" }}
                  />
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button onClick={run} disabled={!text.trim() || scanning} className="btn-primary !py-2.5 text-sm">
                  <Play size={15} /> {review ? "Run again" : "Analyse request"}
                </button>
                {review && (
                  <button onClick={() => setReview(null)} className="btn-ghost">
                    Edit text
                  </button>
                )}
                <button onClick={continueInStudio} className="btn-ghost ml-auto">
                  Continue in the studio <ArrowUpRight size={14} />
                </button>
              </div>
            </div>

            {/* Result */}
            <div className="flex min-h-[420px] flex-col p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <div role="tablist" aria-label="Result view" className="flex rounded-full border border-line p-1 text-[13px]">
                  {(["points", "questions"] as const).map((t) => (
                    <button
                      key={t}
                      role="tab"
                      aria-selected={tab === t}
                      onClick={() => setTab(t)}
                      disabled={!review}
                      className={`rounded-full px-3 py-1 font-medium transition disabled:opacity-40 ${tab === t ? "bg-violet/25 text-fg" : "text-muted hover:text-fg"}`}
                    >
                      {t === "points" ? "Requirements" : `Questions${review ? ` (${questions.length})` : ""}`}
                    </button>
                  ))}
                </div>
                {counts && tab === "points" && (
                  <div className="flex flex-wrap gap-1.5">
                    {(["all", "confirmed", "unclear", "missing"] as const).map((f) => (
                      <button
                        key={f}
                        onClick={() => setFilter(f)}
                        aria-pressed={filter === f}
                        className={`chip ${f === "all" ? "chip-neutral" : CHIP[f]} transition ${filter === f ? "ring-1 ring-fg/60" : "opacity-80 hover:opacity-100"}`}
                      >
                        {f === "all" ? `All ${review!.points.length}` : `${NAME[f]} ${counts[f]}`}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 flex-1">
                {!review && !scanning && (
                  <div className="grid h-full min-h-[300px] place-items-center rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">
                    Run the analysis to see every point classified, with the client&apos;s exact words.
                  </div>
                )}
                {scanning && (
                  <div className="space-y-3" aria-live="polite">
                    <span className="sr-only">Analysing</span>
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="h-16 animate-pulse rounded-2xl bg-fg/5" style={{ animationDelay: `${i * 120}ms` }} />
                    ))}
                  </div>
                )}
                {review && !scanning && tab === "points" && (
                  <ul className="max-h-[440px] space-y-2.5 overflow-y-auto pr-1" data-lenis-prevent>
                    <AnimatePresence initial>
                      {shown.map((p, i) => (
                        <motion.li
                          key={p.id}
                          layout
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ delay: Math.min(i, 10) * 0.04, duration: 0.35 }}
                        >
                          <button
                            onClick={() => setSelected(p.id)}
                            className={`w-full rounded-2xl border p-3.5 text-left transition ${selected === p.id ? "border-electric/70 bg-electric/10" : "border-line bg-ink/30 hover:border-violet/40"}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-fg">{p.title}</span>
                              <span className={`chip ${CHIP[p.label]}`}>{NAME[p.label]}</span>
                            </div>
                            {p.quote ? (
                              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-muted">
                                <q className="italic text-[#c9c4ff]">{p.quote}</q>
                                {(p.quoteStatus === "found" || p.quoteStatus === "fuzzy") && (
                                  <span className="inline-flex items-center gap-1 text-xs text-ok">
                                    <ShieldCheck size={12} /> Quote verified
                                  </span>
                                )}
                              </p>
                            ) : (
                              <p className="mt-1.5 text-sm text-muted">{p.note ?? "Not addressed in the request."}</p>
                            )}
                            {p.question && p.label !== "confirmed" && <p className="mt-1.5 text-sm text-fg/80">Ask: {p.question}</p>}
                          </button>
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                )}
                {review && !scanning && tab === "questions" && (
                  <ol className="space-y-2.5">
                    {questions.map((q, i) => (
                      <motion.li
                        key={q.id}
                        initial={{ opacity: 0, x: 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="flex gap-3 rounded-2xl border border-line bg-ink/30 p-3.5 text-sm text-fg"
                      >
                        <span className="font-mono text-violet">{i + 1}</span>
                        {q.text}
                      </motion.li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
