"use client";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Copy, MessageCircle, Plus, RotateCcw, Trash2 } from "lucide-react";
import type { Question } from "@/lib/core/types";
import { uid } from "@/lib/core/types";
import { questionsToChat, questionsToMarkdown, questionsToText } from "@/lib/core/export";
import { copyText } from "@/lib/studio/clipboard";
import { useToast } from "./Toast";

interface Props {
  questions: Question[];
  title: string;
  onChange: (qs: Question[]) => void;
  onReset: () => void;
}

export function QuestionsPanel({ questions, title, onChange, onReset }: Props) {
  const notify = useToast();
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= questions.length) return;
    const next = [...questions];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const copy = async (text: string, what: string) => notify((await copyText(text)) ? `${what} copied` : "Copy failed. Please select the text and copy it manually.", "ok");
  const valid = questions.filter((q) => q.text.trim());

  return (
    <div className="glass rounded-2xl p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-medium text-electric">Ranked by impact on delivery</div>
          <h2 className="mt-1 font-display text-lg font-semibold text-fg">Questions for the client</h2>
        </div>
        <span className={`chip ${valid.length >= 5 && valid.length <= 7 ? "chip-confirmed" : "chip-unclear"}`}>{valid.length} / 7</span>
      </div>

      <ol className="mt-4 space-y-2">
        <AnimatePresence initial={false}>
          {questions.map((q, i) => (
            <motion.li key={q.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -16 }} className="group flex items-start gap-2 rounded-xl border border-line bg-panel p-2">
              <span className="mt-1.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-electric/15 text-xs font-medium text-electric">{i + 1}</span>
              <textarea
                aria-label={`Question ${i + 1}`}
                value={q.text}
                rows={2}
                onChange={(e) => onChange(questions.map((x) => (x.id === q.id ? { ...x, text: e.target.value } : x)))}
                className="min-h-[2.5rem] w-full resize-none rounded-md border border-transparent bg-transparent px-1 py-1 text-sm text-fg outline-none hover:border-line focus:border-electric"
              />
              <div className="no-print flex shrink-0 flex-col">
                <button aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0} className="rounded p-0.5 text-muted hover:text-fg disabled:opacity-25"><ArrowUp size={14} /></button>
                <button aria-label="Move down" onClick={() => move(i, 1)} disabled={i === questions.length - 1} className="rounded p-0.5 text-muted hover:text-fg disabled:opacity-25"><ArrowDown size={14} /></button>
                <button aria-label="Delete question" onClick={() => onChange(questions.filter((x) => x.id !== q.id))} className="rounded p-0.5 text-muted hover:text-miss"><Trash2 size={14} /></button>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>

      <div className="no-print mt-3 flex flex-wrap gap-2">
        <button className="btn-ghost !py-1.5 text-xs" onClick={() => onChange([...questions, { id: uid("q"), text: "", weight: 1 }])}>
          <Plus size={14} /> Add question
        </button>
        <button className="btn-ghost !py-1.5 text-xs" onClick={onReset}>
          <RotateCcw size={14} /> Restore ranked list
        </button>
      </div>

      <div className="no-print mt-4 grid gap-2 border-t border-line pt-4 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
        <button className="btn-ghost justify-center text-xs" disabled={!valid.length} onClick={() => copy(questionsToText(valid), "Questions")}>
          <Copy size={14} /> Copy as text
        </button>
        <button className="btn-ghost justify-center text-xs" disabled={!valid.length} onClick={() => copy(questionsToMarkdown(valid), "Markdown")}>
          <Copy size={14} /> Copy as Markdown
        </button>
        <button className="btn-primary justify-center !py-2 text-xs" disabled={!valid.length} onClick={() => copy(questionsToChat(valid, title), "Client message")}>
          <MessageCircle size={14} /> Copy as message
        </button>
      </div>
    </div>
  );
}
