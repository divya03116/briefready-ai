"use client";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import type { Category, Label, Point } from "@/lib/core/types";
import { CATEGORIES, CATEGORY_LABEL, uid } from "@/lib/core/types";
import { locateQuote } from "@/lib/core/quote";
import { DEFAULT_WEIGHT } from "@/lib/core/pipeline";

interface Props {
  request: string;
  onAdd: (p: Point, warning?: string) => void;
}

export function AddPoint({ request, onAdd }: Props) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState<Label>("confirmed");
  const [category, setCategory] = useState<Category>("feature");
  const [title, setTitle] = useState("");
  const [quote, setQuote] = useState("");
  const [question, setQuestion] = useState("");

  const reset = () => {
    setTitle("");
    setQuote("");
    setQuestion("");
    setOpen(false);
  };

  const submit = () => {
    if (!title.trim()) return;
    let finalLabel = label;
    let warning: string | undefined;
    const p: Point = {
      id: uid(),
      label,
      category,
      title: title.trim(),
      source: "user",
      quoteStatus: "none",
      weight: DEFAULT_WEIGHT[category],
      question: label !== "confirmed" ? question.trim() || undefined : undefined,
    };
    if (quote.trim()) {
      const m = locateQuote(request, quote);
      p.quoteStatus = m.status;
      if (m.span) {
        p.span = m.span;
        p.quote = request.slice(m.span[0], m.span[1]);
      } else {
        p.quote = quote.trim();
        if (label === "confirmed") {
          finalLabel = "unclear";
          p.needsReview = true;
          warning = "The quoted text was not found in the request, so the point has been added as Unclear.";
        }
      }
    }
    p.label = finalLabel;
    onAdd(p, warning);
    reset();
  };

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="btn-ghost w-full justify-center border-dashed">
        <Plus size={16} /> Add a point manually
      </button>
    );

  return (
    <div className="rounded-xl border border-electric/30 bg-electric/5 p-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-fg">Add a point</span>
        <button aria-label="Cancel" onClick={reset} className="text-muted hover:text-fg">
          <X size={16} />
        </button>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <select aria-label="Label" value={label} onChange={(e) => setLabel(e.target.value as Label)} className="field !py-1.5 text-sm">
          <option value="confirmed">Confirmed</option>
          <option value="unclear">Unclear</option>
          <option value="missing">Missing</option>
        </select>
        <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value as Category)} className="field !py-1.5 text-sm">
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABEL[c]}
            </option>
          ))}
        </select>
      </div>
      <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title, for example: Online booking" className="field mt-2 !py-1.5 text-sm" />
      {label !== "missing" && (
        <input value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="Exact wording from the request (will be verified)" className="field mt-2 !py-1.5 text-sm" />
      )}
      {label !== "confirmed" && (
        <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Question for the client" className="field mt-2 !py-1.5 text-sm" />
      )}
      <button onClick={submit} disabled={!title.trim()} className="btn-primary mt-3 !py-2 text-sm">
        <Plus size={16} /> Add point
      </button>
    </div>
  );
}
