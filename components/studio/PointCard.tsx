"use client";
import { motion } from "framer-motion";
import { AlertTriangle, BadgeCheck, Bot, ListChecks, Ruler, Trash2, User, CircleDashed } from "lucide-react";
import { forwardRef } from "react";
import type { Category, Label, Point } from "@/lib/core/types";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/core/types";

const LABELS: Label[] = ["confirmed", "unclear", "missing"];

const SOURCE = {
  ai: { icon: Bot, text: "AI proposed" },
  rules: { icon: Ruler, text: "Rule-based" },
  checklist: { icon: ListChecks, text: "Checklist" },
  user: { icon: User, text: "Added manually" },
} as const;

function QuoteBadge({ p }: { p: Point }) {
  if (p.quoteStatus === "found")
    return (
      <span className="flex items-center gap-1 text-[11px] text-ok">
        <BadgeCheck size={13} /> Citation verified
      </span>
    );
  if (p.quoteStatus === "fuzzy")
    return (
      <span className="flex items-center gap-1 text-[11px] text-electric">
        <BadgeCheck size={13} /> Close match found
      </span>
    );
  if (p.quoteStatus === "not_found")
    return (
      <span className="flex items-center gap-1 text-[11px] text-warn">
        <AlertTriangle size={13} /> Citation not found; review required
      </span>
    );
  return (
    <span className="flex items-center gap-1 text-[11px] text-muted">
      <CircleDashed size={13} /> Not addressed in the request
    </span>
  );
}

interface Props {
  point: Point;
  selected: boolean;
  onSelect: () => void;
  onChange: (patch: Partial<Point>) => void;
  onDelete: () => void;
}

export const PointCard = forwardRef<HTMLDivElement, Props>(function PointCard({ point: p, selected, onSelect, onChange, onDelete }, ref) {
  const Src = SOURCE[p.source];
  return (
    <motion.div
      ref={ref}
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20 }}
      onClick={onSelect}
      className={`scroll-mt-36 rounded-xl border p-3 transition-colors ${
        selected ? "border-electric bg-electric/5 shadow-[0_0_0_1px_#1a73e8]" : "border-line bg-panel hover:shadow-sm"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Label" className="flex gap-1">
          {LABELS.map((l) => (
            <button
              key={l}
              role="radio"
              aria-checked={p.label === l}
              onClick={(e) => {
                e.stopPropagation();
                onChange({ label: l, needsReview: l === "confirmed" ? false : p.needsReview });
              }}
              className={`chip transition ${p.label === l ? `chip-${l}` : "border border-transparent text-muted hover:text-fg"}`}
            >
              {l[0].toUpperCase() + l.slice(1)}
            </button>
          ))}
        </div>
        <span className="ml-auto flex items-center gap-1 text-[11px] text-muted" title={Src.text}>
          <Src.icon size={13} /> {Src.text}
        </span>
        <button
          aria-label={`Delete ${p.title}`}
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="rounded-full p-1 text-muted hover:bg-miss/10 hover:text-miss"
        >
          <Trash2 size={15} />
        </button>
      </div>

      <div className="mt-2 flex gap-2">
        <input
          aria-label="Point title"
          value={p.title}
          onChange={(e) => onChange({ title: e.target.value })}
          onClick={(e) => e.stopPropagation()}
          className="w-full rounded-md border border-transparent bg-transparent px-1 py-0.5 font-medium text-fg outline-none hover:border-line focus:border-electric"
        />
        <select
          aria-label="Category"
          value={p.category}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onChange({ category: e.target.value as Category })}
          className="rounded-md border border-line bg-panel px-1.5 text-xs text-muted"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABEL[c]}
            </option>
          ))}
        </select>
      </div>

      {p.quote && <div className="mt-1 px-1 text-[13px] italic text-fg">“{p.quote}”</div>}
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
        <QuoteBadge p={p} />
        {p.note && <span className="text-[12px] text-muted">{p.note}</span>}
      </div>

      {p.label !== "confirmed" && (
        <label className="mt-2 block px-1" onClick={(e) => e.stopPropagation()}>
          <span className="text-[11px] font-medium text-muted">Suggested question for the client</span>
          <input
            value={p.question ?? ""}
            placeholder="Add a question for the client…"
            onChange={(e) => onChange({ question: e.target.value })}
            className="field mt-1 !py-1.5 text-sm"
          />
        </label>
      )}
    </motion.div>
  );
});
