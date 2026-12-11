"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { usePortal } from "@/components/portal/PortalProvider";
import { Card, Empty, PageHeader } from "@/components/portal/ui";
import { dateLabel } from "@/lib/portal/api";
import { latestVersion } from "@/lib/portal/types";

export default function ClientBriefs() {
  const { projects } = usePortal();
  const withBriefs = projects.filter((p) => p.versions.length);
  return (
    <div>
      <PageHeader title="Project Briefs" subtitle="The written brief for each project: what's confirmed, what's still unclear and what hasn't been decided." />
      {withBriefs.length === 0 ? (
        <Empty title="No briefs yet" body="When a freelancer finishes a brief for one of your requests, you'll read it, comment on it and approve it here." />
      ) : (
        <div className="space-y-3">
          {withBriefs.map((p) => {
            const v = latestVersion(p)!;
            const c = v.points.reduce((a, x) => ({ ...a, [x.label]: a[x.label] + 1 }), { confirmed: 0, unclear: 0, missing: 0 });
            return (
              <Card key={p.id} className="flex flex-wrap items-center gap-4">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-semibold">{v.title}</p>
                  <p className="text-sm text-muted">Version {v.version} · {dateLabel(v.createdAt)} · {v.status === "submitted" ? "Waiting for your decision" : v.status === "approved" ? "Approved" : v.status === "changes_requested" ? "Changes requested" : "Replaced"}</p>
                  <p className="mt-2 flex flex-wrap gap-2 text-xs"><span className="chip chip-confirmed">{c.confirmed} confirmed</span><span className="chip chip-unclear">{c.unclear} unclear</span><span className="chip chip-missing">{c.missing} missing</span></p>
                </div>
                <Link href={`/client/projects/${p.id}`} className="btn-ghost text-sm">Read brief <ArrowUpRight size={15} /></Link>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
