"use client";
import Link from "next/link";
import { BadgeCheck, Undo2 } from "lucide-react";
import { usePortal } from "@/components/portal/PortalProvider";
import { Card, Empty, PageHeader } from "@/components/portal/ui";
import { dateLabel } from "@/lib/portal/api";

export default function Approvals() {
  const { projects } = usePortal();
  const pending = projects.filter((p) => p.status === "awaiting_client");
  const history = projects.flatMap((p) => p.versions.filter((v) => v.decidedAt).map((v) => ({ p, v }))).sort((a, b) => b.v.decidedAt! - a.v.decidedAt!);
  return (
    <div>
      <PageHeader title="Approvals" subtitle="Approve a brief when it matches what you want, or ask for changes. Every decision is recorded with the date and time." />
      <h2 className="mb-3 font-display text-xl font-semibold">Waiting for you</h2>
      {pending.length === 0 ? <Empty title="No briefs waiting" body="When a freelancer sends a brief, you'll be able to approve it or ask for changes here." /> : (
        <div className="space-y-3">
          {pending.map((p) => (
            <Card key={p.id} className="flex flex-wrap items-center gap-4 !border-[#1c1b19] bg-[#fffaf0]">
              <div className="min-w-0 flex-1"><p className="font-display text-lg font-semibold">{p.name}</p><p className="text-sm text-muted">Version {p.versions[p.versions.length - 1].version} from {p.freelancerName}</p></div>
              <Link href={`/client/projects/${p.id}`} className="btn-primary text-sm">Review and decide</Link>
            </Card>
          ))}
        </div>
      )}
      <h2 className="mb-3 mt-9 font-display text-xl font-semibold">Decision history</h2>
      {history.length === 0 ? <p className="text-sm text-muted">No decisions yet.</p> : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {history.map(({ p, v }) => (
            <li key={`${p.id}-${v.version}`} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
              {v.status === "approved" ? <BadgeCheck className="text-ok" size={20} /> : <Undo2 className="text-miss" size={20} />}
              <div className="min-w-0 flex-1"><p className="font-medium">{p.name} · version {v.version}</p><p className="text-sm text-muted">{v.status === "approved" ? "Approved" : "Changes requested"} by {v.decidedBy} on {dateLabel(v.decidedAt!)}{v.status === "changes_requested" && v.changeNote ? `. “${v.changeNote}”` : ""}</p></div>
              <Link href={`/client/projects/${p.id}`} className="text-sm font-semibold underline underline-offset-4">Open</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
