"use client";
import { ArrowLeft, ClipboardCopy, Download, FileDown, Printer, RefreshCw } from "lucide-react";
import type { Question } from "@/lib/core/types";
import { docToMarkdown, docToText, questionsToMarkdown, type PMNode } from "@/lib/core/export";
import { copyText, downloadFile, slugify } from "@/lib/studio/clipboard";
import type { Session } from "@/lib/studio/session";
import { BriefEditor } from "./BriefEditor";
import { QuestionsPanel } from "./QuestionsPanel";
import { useToast } from "./Toast";

interface Props {
  session: Session & { brief: NonNullable<Session["brief"]>; questions: Question[] };
  onDoc: (doc: PMNode) => void;
  onQuestions: (qs: Question[]) => void;
  onResetQuestions: () => void;
  onRegenerate: () => void;
  onBack: () => void;
}

export function BriefStep({ session, onDoc, onQuestions, onResetQuestions, onRegenerate, onBack }: Props) {
  const notify = useToast();
  const { brief, questions } = session;
  const doc = brief.doc;
  const validQs = questions.filter((q) => q.text.trim());

  const fullMarkdown = () => (doc ? docToMarkdown(doc) : "") + "\n" + questionsToMarkdown(validQs);
  const copy = async (text: string, what: string) => notify((await copyText(text)) ? `${what} copied` : "Copy failed. Please select the text and copy it manually.");

  return (
    <div className="mx-auto max-w-7xl">
      <div className="no-print glass sticky top-[68px] z-20 flex !bg-ink/80 flex-wrap items-center gap-2 rounded-2xl px-3 py-2.5 sm:px-4">
        <button onClick={onBack} className="btn-ghost !px-2.5" aria-label="Back to review">
          <ArrowLeft size={16} />
        </button>
        <span className="text-xs font-medium text-electric">Brief</span>
        <span className="chip chip-unclear">Draft: requires review</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <button className="btn-ghost !py-1.5 text-xs" disabled={!doc} onClick={() => doc && copy(docToText(doc) + "\nQUESTIONS FOR THE CLIENT\n\n" + validQs.map((q, i) => `${i + 1}. ${q.text}`).join("\n"), "Brief")}>
            <ClipboardCopy size={14} /> Copy text
          </button>
          <button className="btn-ghost !py-1.5 text-xs" disabled={!doc} onClick={() => copy(fullMarkdown(), "Markdown")}>
            <ClipboardCopy size={14} /> Copy Markdown
          </button>
          <button className="btn-ghost !py-1.5 text-xs" disabled={!doc} onClick={() => { downloadFile(`${slugify(brief.title)}-brief.md`, fullMarkdown()); notify("Markdown file downloaded"); }}>
            <Download size={14} /> .md
          </button>
          <button className="btn-ghost !py-1.5 text-xs" disabled={!doc} onClick={() => { downloadFile(`${slugify(brief.title)}-brief.txt`, docToText(doc!), "text/plain;charset=utf-8"); notify("Text file downloaded"); }}>
            <FileDown size={14} /> .txt
          </button>
          <button className="btn-primary !py-1.5 text-xs" onClick={() => window.print()}>
            <Printer size={14} /> Print or save as PDF
          </button>
        </div>
      </div>

      <div className="print-area mt-4 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <section className="glass glow-border overflow-hidden rounded-2xl">
          <BriefEditor key={brief.version} initial={doc ?? brief.html} onChange={onDoc} />
        </section>
        <aside className="space-y-4">
          <QuestionsPanel questions={questions} title={brief.title} onChange={onQuestions} onReset={onResetQuestions} />
          <div className="no-print glass rounded-2xl p-4 text-sm text-muted">
            <p>
              This brief is generated from <b className="text-fg">confirmed points only</b>. To include another point, change its label in the review and
              regenerate the brief.
            </p>
            <button className="btn-ghost mt-3 text-xs" onClick={onRegenerate}>
              <RefreshCw size={14} /> Regenerate from review
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
