"use client";
import { Magnetic } from "@/components/fx/Tilt";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { useMemo } from "react";
import { ActivityFeed } from "@/components/portal/ActivityFeed";
import { usePortal } from "@/components/portal/PortalProvider";
import { Card, Empty, PageHeader, Progress, Stat, StatusBadge } from "@/components/portal/ui";
import { progressOf, waitingOnClient } from "@/lib/portal/types";

export default function ClientDashboard() {
  const { user, projects } = usePortal();
  const stats = useMemo(() => {
    const active = projects.filter((p) => p.status !== "completed").length;
    const approvals = projects.filter((p) => waitingOnClient(p).total > 0);
    const questions = projects.reduce((n, p) => n + p.questions.filter((q) => q.status === "sent").length, 0);
    return { total: projects.length, active, approvals, questions };
  }, [projects]);
  const activity = useMemo(
    () => projects.flatMap((p) => p.activity.map((a) => ({ ...a, project: p.name }))).sort((a, b) => b.at - a.at).slice(0, 8),
    [projects]
  );
  const first = user.name.split(" ")[0];

  return (
    <div>
      <PageHeader
        eyebrow={user.company ?? "Client portal"}
        title={`Welcome back, ${first}`}
        subtitle={stats.approvals.length || stats.questions ? "A few things are waiting for you." : "You're all caught up. Start a new project whenever you're ready."}
        action={<Magnetic><Link href="/client/new" className="btn-primary text-base"><Plus size={18} /> Start a New Project</Link></Magnetic>}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat i={0} label="Total projects" value={stats.total} />
        <Stat i={1} label="Active projects" value={stats.active} tone="ok" />
        <Stat i={2} label="Pending approvals" value={stats.approvals.length} tone={stats.approvals.length ? "accent" : "plain"} hint={stats.approvals.length ? "A brief, change or quote is waiting for you" : "Nothing to approve"} />
        <Stat i={3} label="Questions awaiting answers" value={stats.questions} tone={stats.questions ? "warn" : "plain"} hint={stats.questions ? "Your freelancer needs your input" : "All answered"} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="needs-h">
          <h2 id="needs-h" className="mb-3 font-display text-xl font-semibold">Needs your attention</h2>
          {stats.approvals.length === 0 && stats.questions === 0 ? (
            <Empty title="Nothing is waiting on you" body="When a freelancer sends a brief or asks a question, it will show up here." />
          ) : (
            <div className="space-y-3">
              {stats.approvals.map((p) => (
                <Card key={p.id} className="flex flex-wrap items-center gap-3 !border-[#1c1b19] bg-[#fffaf0]">
                  <div className="min-w-0 flex-1"><p className="font-semibold">{p.name}</p><p className="text-sm text-muted">{p.freelancerName} sent a brief for your approval.</p></div>
                  <Link href={`/client/projects/${p.id}`} className="btn-primary !py-2 text-sm">Review brief <ArrowRight size={15} /></Link>
                </Card>
              ))}
              {projects.filter((p) => p.questions.some((q) => q.status === "sent")).map((p) => (
                <Card key={p.id} className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1"><p className="font-semibold">{p.name}</p><p className="text-sm text-muted">{p.questions.filter((q) => q.status === "sent").length} question(s) to answer</p></div>
                  <Link href="/client/clarifications" className="btn-ghost !py-2 text-sm">Answer <ArrowRight size={15} /></Link>
                </Card>
              ))}
            </div>
          )}

          <h2 className="mb-3 mt-8 font-display text-xl font-semibold">Your projects</h2>
          {projects.length === 0 ? (
            <Empty title="No projects yet" body="Describe what you need in your own words. A freelancer will turn it into a clear brief for you to approve." action={<Link href="/client/new" className="btn-primary">Submit a request</Link>} />
          ) : (
            <div className="space-y-3">
              {projects.slice(0, 4).map((p) => (
                <Link key={p.id} href={`/client/projects/${p.id}`} className="glass block rounded-2xl p-4 transition hover:-translate-y-0.5">
                  <div className="flex items-center justify-between gap-3"><p className="font-display text-lg font-semibold">{p.name}</p><StatusBadge status={p.status} role="client" /></div>
                  <div className="mt-3"><Progress value={progressOf(p)} /></div>
                </Link>
              ))}
              {projects.length > 4 && <Link href="/client/projects" className="inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-4">See all {projects.length} projects <ArrowRight size={14} /></Link>}
            </div>
          )}
        </section>
        <section aria-labelledby="act-h">
          <h2 id="act-h" className="mb-3 font-display text-xl font-semibold">Recent activity</h2>
          <Card><ActivityFeed items={activity} empty="Activity from your projects will appear here." /></Card>
        </section>
      </div>
    </div>
  );
}
