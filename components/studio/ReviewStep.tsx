"use client";
import { AnimatePresence } from "framer-motion";
import { ArrowLeft, Bot, FileText, Info, ShieldCheck, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Label, Point, Review } from "@/lib/core/types";
import { PROJECT_TYPE_LABEL } from "@/lib/core/types";
import { countLabels } from "@/lib/core/pipeline";
import { HighlightedRequest } from "./HighlightedRequest";
import { PointCard } from "./PointCard";
import { AddPoint } from "./AddPoint";
import { useToast } from "./Toast";

type Filter = "all" | Label;

interface Props {
  review: Review;
  onPoints: (points: Point[]) => void;
  onGenerate: () => void;
  onBack: () => void;
}

export function ReviewStep({ review, onPoints, onGenerate, onBack }: Props) {
  const notify = useToast();
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const cardRefs = useRef(new Map<string, HTMLDivElement>());
  const counts = countLabels(review.points);
  const needsReview = review.points.filter((p) => p.needsReview).length;
  const aiCount = review.points.filter((p) => p.source === "ai").length;
  const visible = review.points.filter((p) => filter === "all" || p.label === filter);

  useEffect(() => {
    if (selected) cardRefs.current.get(selected)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected]);

  const update = (id: string, patch: Partial<Point>) =>
    onPoints(review.points.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const remove = (id: string) => {
    onPoints(review.points.filter((p) => p.id !== id));
    if (selected === id) setSelected(null);
  };

  const tabs: { id: Filter; label: string; n: number; cls: string }[] = [
    { id: "all", label: "All", n: review.points.length, cls: "chip-neutral" },
    { id: "confirmed", label: "Confirmed", n: counts.confirmed, cls: "chip-confirmed" },
    { id: "unclear", label: "Unclear", n: counts.unclear, cls: "chip-unclear" },
    { id: "missing", label: "Missing", n: counts.missing, cls: "chip-missing" },
  ];

  return (
    <div className="mx-auto max-w-7xl">
      <div className="glass sticky top-[68px] z-20 flex !bg-ink/80 flex-wrap items-center gap-2 rounded-2xl px-3 py-2.5 sm:px-4">
        <button onClick={onBack} className="btn-ghost !px-2.5" aria-label="Back to paste">
          <ArrowLeft size={16} />
        </button>
        <span className="mr-1 text-xs font-medium text-electric">Review</span>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter points">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={filter === t.id}
              onClick={() => setFilter(t.id)}
              className={`chip transition ${filter === t.id ? t.cls + " ring-1 ring-electric/40" : "border border-line text-muted hover:text-fg"}`}
            >
              {t.label} {t.n}
            </button>
          ))}
        </div>
        <button onClick={onGenerate} className="btn-primary ml-auto !py-2 text-sm">
          <FileText size={16} /> Generate brief
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        {review.aiUsed ? (
          <span className="flex items-center gap-1.5 rounded-lg border border-electric/30 bg-electric/15 px-2.5 py-1.5 text-[#a9c0ff]">
            <Bot size={14} /> Gemini proposed {aiCount} point{aiCount === 1 ? "" : "s"}; every citation was verified against the request
          </span>
        ) : (
          <span className="flex items-center gap-1.5 rounded-lg border border-warn/30 bg-warn/10 px-2.5 py-1.5 text-warn">
            <Info size={14} /> {review.aiError ?? "Rule-based scan only."}
          </span>
        )}
        {needsReview > 0 && (
          <span className="flex items-center gap-1.5 rounded-lg border border-warn/30 bg-warn/10 px-2.5 py-1.5 text-warn">
            <TriangleAlert size={14} /> {needsReview} AI-proposed point{needsReview === 1 ? "" : "s"} could not be verified and require{needsReview === 1 ? "s" : ""} your review
          </span>
        )}
        <span className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-muted">
          <ShieldCheck size={14} className="text-ok" /> Only Confirmed points are included in the brief
        </span>
      </div>
      {review.notes?.map((n) => (
        <p key={n} role="note" className="mt-2 flex items-start gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-muted">
          <Info size={14} className="mt-px shrink-0" /> {n}
        </p>
      ))}

      <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_1.1fr]">
        <section className="glass h-fit rounded-2xl p-5 lg:sticky lg:top-[136px]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Original request</span>
            <span className="chip chip-neutral">{PROJECT_TYPE_LABEL[review.projectType]}</span>
          </div>
          <div className="mt-4 max-h-[55vh] overflow-auto pr-1">
            <HighlightedRequest text={review.request} points={review.points} selectedId={selected} onSelect={setSelected} />
          </div>
          <div className="mt-4 flex flex-wrap gap-3 border-t border-line pt-3 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="hl hl-confirmed">abc</span> Confirmed</span>
            <span className="flex items-center gap-1.5"><span className="hl hl-unclear">abc</span> Unclear</span>
            <span className="italic">Select a point to see its source in the request.</span>
          </div>
        </section>

        <section className="space-y-2.5" aria-label="Review points">
          <AnimatePresence initial={false}>
            {visible.map((p) => (
              <PointCard
                key={p.id}
                ref={(el) => {
                  if (el) cardRefs.current.set(p.id, el);
                  else cardRefs.current.delete(p.id);
                }}
                point={p}
                selected={selected === p.id}
                onSelect={() => setSelected(p.id)}
                onChange={(patch) => update(p.id, patch)}
                onDelete={() => remove(p.id)}
              />
            ))}
          </AnimatePresence>
          {visible.length === 0 && <p className="rounded-xl border border-line p-6 text-center text-sm text-muted">No points match this filter.</p>}
          <AddPoint
            request={review.request}
            onAdd={(p, warning) => {
              onPoints([...review.points, p]);
              setSelected(p.id);
              setFilter("all");
              notify(warning ?? "Point added to the review", warning ? "warn" : "ok");
            }}
          />
        </section>
      </div>
    </div>
  );
}
