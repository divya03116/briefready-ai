"use client";
import { Bot, ClipboardCopy, ListChecks, Loader2, MessageCircleQuestion, Plus, Send, Sparkles } from "lucide-react";
import { useState } from "react";
import { usePortal } from "@/components/portal/PortalProvider";
import { Card, Empty, PageHeader, Skeleton } from "@/components/portal/ui";
import { useToast } from "@/components/studio/Toast";
import { api } from "@/lib/portal/api";
import { copyText } from "@/lib/studio/clipboard";

type Task = "questions" | "summary" | "deliverables" | "ask";
const TASKS: { id: Task; label: string; hint: string; icon: typeof Bot }[] = [
  { id: "questions", label: "Draft client questions", hint: "Five polite questions, most blocking first", icon: MessageCircleQuestion },
  { id: "summary", label: "Summarise for the client", hint: "A short plain-language update", icon: Send },
  { id: "deliverables", label: "Suggest deliverables", hint: "Only things the client asked for", icon: ListChecks },
  { id: "ask", label: "Ask a question", hint: "About this project's request or brief", icon: Bot },
];

const lines = (t: string) => t.split("\n").map((l) => l.replace(/^\s*(\d+[.)]|[-*•])\s*/, "").trim()).filter((l) => l.length > 3);

export default function Assistant() {
  const { projects, act } = usePortal();
  const notify = useToast();
  const [pid, setPid] = useState("");
  const [task, setTask] = useState<Task>("questions");
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<{ text: string; engine: string; task: Task; pid: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const target = pid || projects[0]?.id || "";

  if (projects.length === 0) return <div><PageHeader title="AI Assistant" /><Empty title="Create a project first" body="The assistant works from a project's request, analysis and brief." /></div>;

  const run = async () => {
    setBusy(true); setError(null); setOut(null);
    try {
      const res = await api<{ text: string; engine: string }>("/api/assistant", { projectId: target, task, prompt: prompt.trim() || undefined });
      setOut({ ...res, task, pid: target });
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const addQuestions = async () => {
    if (!out) return;
    try { await act(out.pid, { action: "question", op: "add_many", items: lines(out.text).slice(0, 12).map((t) => ({ text: t.slice(0, 500) })) }); notify("Added to the project as draft questions"); } catch { /* toast */ }
  };
  const addDeliverables = async () => {
    if (!out) return;
    try { for (const t of lines(out.text).slice(0, 12)) await act(out.pid, { action: "deliverable", op: "add", text: t.slice(0, 240) }, true); notify("Added to the project's deliverables"); } catch (e) { notify((e as Error).message, "warn"); }
  };

  return (
    <div className="max-w-4xl">
      <PageHeader title="AI Assistant" subtitle="Ask Gemini to work from a project's request, analysis and brief. It never invents requirements, and you decide what to keep." />
      <Card>
        <label className="block text-sm font-medium">Project
          <select className="field mt-1.5" value={target} onChange={(e) => { setPid(e.target.value); setOut(null); }}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </label>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="What should it do?">
          {TASKS.map((t) => (
            <button key={t.id} role="radio" aria-checked={task === t.id} onClick={() => setTask(t.id)} className={`flex items-start gap-3 rounded-xl border-[1.5px] p-3 text-left transition ${task === t.id ? "border-[#1c1b19] bg-[var(--color-accent)] shadow-[0_3px_0_#1c1b19]" : "border-fg/20 bg-white hover:border-fg/50"}`}>
              <t.icon size={18} className="mt-0.5 shrink-0" /><span><span className="block text-sm font-semibold">{t.label}</span><span className="block text-xs text-muted">{t.hint}</span></span>
            </button>
          ))}
        </div>
        <label className="mt-4 block text-sm font-medium">{task === "ask" ? "Your question" : "Extra instructions (optional)"}
          <textarea className="field mt-1.5 min-h-[84px]" value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={1000} placeholder={task === "ask" ? "e.g. What should I confirm before quoting?" : "e.g. Keep it friendly and under 100 words"} />
        </label>
        <button className="btn-primary mt-4" disabled={busy || (task === "ask" && !prompt.trim())} onClick={run}>{busy ? <><Loader2 size={16} className="animate-spin" /> Thinking…</> : <><Sparkles size={16} /> Run</>}</button>
      </Card>

      {busy && <Card className="mt-5" ><div className="space-y-2.5" role="status" aria-label="Waiting for the AI"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-2/3" /></div></Card>}
      {error && <p role="alert" className="mt-5 rounded-xl border border-miss/40 bg-miss/10 px-4 py-3 text-sm text-[#9c2f28]">{error}</p>}
      {out && (
        <Card className="mt-5">
          <div className="mb-3 flex flex-wrap items-center gap-2"><h2 className="font-display text-lg font-semibold">Result</h2><span className="chip chip-neutral">{out.engine === "gemini" ? "Gemini" : "Rule-based (no AI key)"}</span></div>
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{out.text}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn-ghost text-sm" onClick={async () => notify((await copyText(out.text)) ? "Copied" : "Copy failed")}><ClipboardCopy size={15} /> Copy</button>
            {out.task === "questions" && <button className="btn-primary text-sm" onClick={addQuestions}><Plus size={15} /> Add as draft questions</button>}
            {out.task === "deliverables" && <button className="btn-primary text-sm" onClick={addDeliverables}><Plus size={15} /> Add to deliverables</button>}
          </div>
        </Card>
      )}
    </div>
  );
}
