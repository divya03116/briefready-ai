"use client";
import Link from "next/link";
import { ClipboardCopy, Download } from "lucide-react";
import { usePortal } from "@/components/portal/PortalProvider";
import { Card, Empty, PageHeader } from "@/components/portal/ui";
import { useToast } from "@/components/studio/Toast";
import { docToMarkdown } from "@/lib/core/export";
import { ago } from "@/lib/portal/api";
import { latestVersion } from "@/lib/portal/types";
import { copyText, downloadFile, slugify } from "@/lib/studio/clipboard";

export default function SavedBriefs() {
  const { projects } = usePortal();
  const notify = useToast();
  const briefs = projects.filter((p) => p.draft?.doc || p.versions.length);
  return (
    <div>
      <PageHeader title="Saved Briefs" subtitle="Your working draft for every project, and the version the client last saw." />
      {briefs.length === 0 ? <Empty title="No saved briefs yet" body="Briefs you create are saved with their project." action={<Link href="/freelancer/new" className="btn-primary">Create New Brief</Link>} /> : (
        <div className="space-y-3">
          {briefs.map((p) => {
            const v = latestVersion(p);
            const doc = p.draft?.doc ?? v?.doc;
            return (
              <Card key={p.id} className="flex flex-wrap items-center gap-4">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-semibold">{p.draft?.title ?? v?.title ?? p.name}</p>
                  <p className="text-sm text-muted">{p.name} · draft saved {ago(p.draft?.updatedAt ?? p.updatedAt)} · {v ? `v${v.version} ${v.status === "submitted" ? "with client" : v.status.replace("_", " ")}` : "not sent yet"}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className="btn-ghost !py-1.5 text-xs" disabled={!doc} onClick={async () => notify((await copyText(docToMarkdown(doc!))) ? "Markdown copied" : "Copy failed")}><ClipboardCopy size={14} /> Copy</button>
                  <button className="btn-ghost !py-1.5 text-xs" disabled={!doc} onClick={() => { downloadFile(`${slugify(p.name)}-brief.md`, docToMarkdown(doc!)); notify("Markdown downloaded"); }}><Download size={14} /> .md</button>
                  <Link href={`/freelancer/projects/${p.id}?tab=brief`} className="btn-primary !py-1.5 text-xs">Open</Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
