"use client";
import Link from "next/link";
import { Deliverables } from "@/components/freelancer/Deliverables";
import { usePortal } from "@/components/portal/PortalProvider";
import { Card, Empty, PageHeader } from "@/components/portal/ui";

export default function DeliverablesPage() {
  const { projects } = usePortal();
  return (
    <div>
      <PageHeader title="Deliverables" subtitle="What you'll hand over on each project. Tick things off as you finish them. The client sees the same list, read-only." />
      {projects.length === 0 ? <Empty title="No projects yet" action={<Link href="/freelancer/new" className="btn-primary">Create New Brief</Link>} /> : (
        <div className="space-y-5">
          {projects.map((p) => (
            <Card key={p.id}>
              <div className="mb-3 flex items-center justify-between gap-3"><h2 className="font-display text-xl font-semibold">{p.name}</h2><Link href={`/freelancer/projects/${p.id}`} className="text-sm font-semibold underline underline-offset-4">Open</Link></div>
              <Deliverables project={p} compact />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
