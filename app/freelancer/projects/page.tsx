"use client";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { useState } from "react";
import { usePortal } from "@/components/portal/PortalProvider";
import { ProjectList } from "@/components/portal/ProjectList";
import { Empty, Field, Modal, PageHeader } from "@/components/portal/ui";
import { useToast } from "@/components/studio/Toast";
import type { ProjectType } from "@/lib/core/types";

export default function FreelancerProjects() {
  const { projects, create } = usePortal();
  const notify = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ name: "", type: "website" as ProjectType, description: "", clientEmail: "" });

  const submit = async () => {
    setBusy(true);
    try {
      const p = await create({ name: f.name.trim(), type: f.type, description: f.description.trim(), clientEmail: f.clientEmail.trim() || undefined });
      notify("Project created. Analyse the request next.");
      router.push(`/freelancer/projects/${p.id}?tab=requirements`);
    } catch (e) { notify((e as Error).message, "warn"); setBusy(false); }
  };

  const newBtn = <button className="btn-primary" onClick={() => setOpen(true)}><Plus size={17} /> New project</button>;
  return (
    <div>
      <PageHeader title="My Projects" subtitle="Everything you're working on, from first message to delivery." action={newBtn} />
      <ProjectList projects={projects} role="freelancer" empty={<Empty title="No projects yet" body="Create a project from a client's message, or take on a request from your dashboard." action={newBtn} />} />
      <Modal open={open} onClose={() => !busy && setOpen(false)} title="New project" wide>
        <div className="space-y-4">
          <Field label="Project name"><input className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={120} /></Field>
          <Field label="Type"><select className="field" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as ProjectType })}><option value="website">Website</option><option value="mobile_app">Mobile app</option><option value="general">General</option></select></Field>
          <Field label="Client's request" hint="Paste the message as received. You'll analyse it next."><textarea className="field min-h-[140px]" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={6000} /></Field>
          <Field label="Client email (optional)"><input type="email" className="field" value={f.clientEmail} onChange={(e) => setF({ ...f, clientEmail: e.target.value })} /></Field>
        </div>
        <div className="mt-5 flex justify-end gap-2"><button className="btn-ghost" disabled={busy} onClick={() => setOpen(false)}>Cancel</button><button className="btn-primary" disabled={busy || f.name.trim().length < 2 || f.description.trim().length < 10} onClick={submit}>{busy && <Loader2 size={16} className="animate-spin" />} Create project</button></div>
      </Modal>
    </div>
  );
}
