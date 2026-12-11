"use client";
import { useState } from "react";
import { FileList, UploadButton } from "@/components/portal/Files";
import { usePortal } from "@/components/portal/PortalProvider";
import { Empty, PageHeader } from "@/components/portal/ui";

export default function ClientFiles() {
  const { projects } = usePortal();
  const [pid, setPid] = useState("");
  const target = pid || projects[0]?.id || "";
  const withFiles = projects.filter((p) => p.files.length);
  return (
    <div>
      <PageHeader title="Files" subtitle="Everything attached to your projects, by you or your freelancer." />
      {projects.length === 0 ? <Empty title="No projects yet" body="Files are attached to a project. Submit a request first." /> : (
        <>
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <select className="field !w-auto" aria-label="Project to attach to" value={target} onChange={(e) => setPid(e.target.value)}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            <UploadButton projectId={target} label="Upload to this project" />
            <span className="text-xs text-muted">PDF, images, text or Word, up to 300 KB.</span>
          </div>
          {withFiles.length === 0 ? <Empty title="No files yet" body="Logos, photos and documents you attach will be listed here." /> : (
            <div className="space-y-6">{withFiles.map((p) => <section key={p.id}><h2 className="mb-2 font-display text-lg font-semibold">{p.name}</h2><FileList project={p} /></section>)}</div>
          )}
        </>
      )}
    </div>
  );
}
