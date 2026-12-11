"use client";
import { Download, FileText, Loader2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { api, ago, fileToBase64 } from "@/lib/portal/api";
import type { ProjectDoc } from "@/lib/portal/types";
import { useToast } from "@/components/studio/Toast";
import { usePortal } from "./PortalProvider";

const kb = (n: number) => (n < 1024 ? `${n} B` : `${Math.round(n / 1024)} KB`);

export function FileList({ project, showProject }: { project: ProjectDoc; showProject?: boolean }) {
  if (!project.files.length) return null;
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
      {project.files.map((f) => (
        <li key={f.id} className="flex items-center gap-3 px-4 py-3">
          <FileText size={18} className="shrink-0 text-muted" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{f.name}</p>
            <p className="text-xs text-muted">{showProject ? `${project.name} · ` : ""}{kb(f.size)} · {f.uploaderName} · {ago(f.uploadedAt)}</p>
          </div>
          <a href={`/api/files/${f.id}`} download={f.name} className="btn-ghost !px-3 !py-1.5 text-xs"><Download size={14} /> Download</a>
        </li>
      ))}
    </ul>
  );
}

export function UploadButton({ projectId, label = "Attach a file" }: { projectId: string; label?: string }) {
  const { merge, reload } = usePortal();
  const notify = useToast();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 300 * 1024) return notify("Files can be up to 300 KB.", "warn");
    setBusy(true);
    try {
      await api(`/api/projects/${projectId}/files`, { name: file.name, data: await fileToBase64(file) });
      const fresh = await api<{ project: ProjectDoc }>(`/api/projects/${projectId}`);
      merge(fresh.project);
      void reload();
      notify(`${file.name} attached`);
    } catch (e) {
      notify((e as Error).message, "warn");
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  };
  return (
    <>
      <input ref={ref} type="file" className="sr-only" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.doc,.docx" onChange={(e) => pick(e.target.files?.[0])} aria-label={label} id={`up-${projectId}`} />
      <label htmlFor={`up-${projectId}`} className={`btn-ghost cursor-pointer text-sm ${busy ? "pointer-events-none opacity-60" : ""}`}>
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} {label}
      </label>
    </>
  );
}
