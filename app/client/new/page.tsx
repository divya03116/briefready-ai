"use client";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Paperclip, Send, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { usePortal } from "@/components/portal/PortalProvider";
import { Card, Field, PageHeader } from "@/components/portal/ui";
import { useToast } from "@/components/studio/Toast";
import { api, fileToBase64 } from "@/lib/portal/api";
import type { ProjectDoc } from "@/lib/portal/types";

const TYPES = [
  { id: "website", label: "Website" },
  { id: "mobile_app", label: "Mobile app" },
  { id: "general", label: "Something else (logo, posts, other)" },
] as const;

export default function NewRequest() {
  const { create, merge } = usePortal();
  const notify = useToast();
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState<(typeof TYPES)[number]["id"]>("website");
  const [description, setDescription] = useState("");
  const [deadline, setDeadline] = useState("");
  const [budget, setBudget] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<ProjectDoc | null>(null);

  const addFiles = (list: FileList | null) => {
    const next = [...files];
    for (const f of Array.from(list ?? [])) {
      if (f.size > 300 * 1024) { notify(`${f.name} is over 300 KB`, "warn"); continue; }
      if (next.length < 5) next.push(f);
    }
    setFiles(next);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      let project = await create({ name, type, description, deadline: deadline || undefined, budget: budget || undefined });
      for (const f of files) {
        await api(`/api/projects/${project.id}/files`, { name: f.name, data: await fileToBase64(f) });
      }
      if (files.length) project = (await api<{ project: ProjectDoc }>(`/api/projects/${project.id}`)).project;
      merge(project);
      setDone(project);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="mx-auto max-w-xl pt-6 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-ok/15 text-ok"><CheckCircle2 size={34} /></span>
        <h1 className="mt-5 font-display text-3xl font-semibold">Request sent</h1>
        <p className="mt-2 text-muted">“{done.name}” is saved. A freelancer can now pick it up, turn it into a brief and send it back for your approval. You&apos;ll see updates on your dashboard.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button className="btn-primary" onClick={() => router.push(`/client/projects/${done.id}`)}>View project</button>
          <button className="btn-ghost" onClick={() => { setDone(null); setName(""); setDescription(""); setDeadline(""); setBudget(""); setFiles([]); }}>Send another request</button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Submit a request" subtitle="Describe what you need the way you'd explain it to a friend. It's fine if it's rough or incomplete. Your freelancer will ask about anything unclear." />
      <Card>
        <form onSubmit={submit} className="space-y-5" noValidate>
          {error && <p role="alert" className="rounded-xl border border-miss/40 bg-miss/10 px-3 py-2.5 text-sm text-[#9c2f28]">{error}</p>}
          <Field label="Project name"><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Website for my bakery" maxLength={120} required /></Field>
          <Field label="Project type">
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Project type">
              {TYPES.map((t) => (
                <button type="button" key={t.id} role="radio" aria-checked={type === t.id} onClick={() => setType(t.id)} className={`rounded-xl border-[1.5px] px-3 py-2.5 text-left text-sm font-medium transition ${type === t.id ? "border-[#1c1b19] bg-[var(--color-accent)] shadow-[0_3px_0_#1c1b19]" : "border-fg/25 bg-white hover:border-fg/60"}`}>{t.label}</button>
              ))}
            </div>
          </Field>
          <Field label="What do you need?" hint={`${description.length}/6000. Include anything you already know: pages, features, who it's for, examples you like.`}>
            <textarea className="field min-h-[170px]" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Hi, we need a website for our bakery. It should show our menu and have a contact form…" maxLength={6000} required />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Deadline" hint="Optional. A date, or words like “before Diwali”."><input className="field" value={deadline} onChange={(e) => setDeadline(e.target.value)} placeholder="e.g. 1 March 2027" maxLength={40} /></Field>
            <Field label="Budget range" hint="Optional."><input className="field" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="e.g. ₹15,000 to ₹20,000" maxLength={60} /></Field>
          </div>
          <Field label="Attachments" hint="Optional. Up to 5 files, 300 KB each (PDF, images, text, Word).">
            <div className="flex flex-wrap items-center gap-2">
              <label className="btn-ghost cursor-pointer text-sm"><Paperclip size={15} /> Add files<input type="file" multiple className="sr-only" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.doc,.docx" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} /></label>
              {files.map((f, i) => (
                <span key={i} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-xs">{f.name}<button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))}><X size={13} /></button></span>
              ))}
            </div>
          </Field>
          <div className="flex justify-end"><button type="submit" disabled={busy || name.trim().length < 2 || description.trim().length < 10} className="btn-primary text-base">{busy ? <><Loader2 size={17} className="animate-spin" /> Sending…</> : <><Send size={17} /> Send request</>}</button></div>
        </form>
      </Card>
    </div>
  );
}
