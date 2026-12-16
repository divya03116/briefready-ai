"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, CalendarDays, Wallet } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { Deliverables } from "@/components/freelancer/Deliverables";
import { BriefTab, OverviewTab, RequirementsTab } from "@/components/freelancer/ProjectTabs";
import { QuestionsPanel } from "@/components/freelancer/Questions";
import { QuoteBuilder } from "@/components/freelancer/QuoteBuilder";
import { ScopeChanges } from "@/components/freelancer/ScopeChanges";
import { usePortal } from "@/components/portal/PortalProvider";
import { Card, Empty, PageSkeleton, Progress, StatusBadge } from "@/components/portal/ui";
import { PROJECT_TYPE_LABEL } from "@/lib/core/types";
import { progressOf } from "@/lib/portal/types";

const TABS = [["overview", "Overview"], ["requirements", "Requirements"], ["brief", "Brief"], ["deliverables", "Deliverables"], ["questions", "Client questions"], ["changes", "Scope changes"], ["quote", "Quote"]] as const;
type Tab = (typeof TABS)[number][0];

function Workspace() {
  const { id } = useParams<{ id: string }>();
  const wanted = useSearchParams().get("tab") as Tab | null;
  const { project: find, ensure } = usePortal();
  const p = find(id);
  const [looked, setLooked] = useState(false);
  useEffect(() => {
    if (find(id)) return;
    let live = true;
    void ensure(id).finally(() => live && setLooked(true));
    return () => { live = false; };
  }, [id, find, ensure]);
  const [tab, setTab] = useState<Tab>(wanted && TABS.some(([t]) => t === wanted) ? wanted : "overview");

  if (!p && !looked) return <PageSkeleton />;
  if (!p) return <Empty title="Project not found" body="It may have been removed, or it belongs to another account." action={<Link href="/freelancer/projects" className="btn-primary">Back to projects</Link>} />;
  const answered = p.questions.filter((q) => q.status === "answered").length;

  return (
    <div>
      <Link href="/freelancer/projects" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-fg"><ArrowLeft size={15} /> All projects</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{PROJECT_TYPE_LABEL[p.type]}{p.clientName ? ` · for ${p.clientName}` : " · no client yet"}</p>
          <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">{p.name}</h1>
        </div>
        <StatusBadge status={p.status} role="freelancer" />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto]">
        <Progress value={progressOf(p)} />
        <div className="flex flex-wrap gap-4 text-sm text-muted">
          {p.deadline && <span className="inline-flex items-center gap-1.5"><CalendarDays size={15} /> {p.deadline}</span>}
          {p.budget && <span className="inline-flex items-center gap-1.5"><Wallet size={15} /> {p.budget}</span>}
        </div>
      </div>
      <div role="tablist" aria-label="Project sections" className="mt-6 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`relative whitespace-nowrap px-4 py-2.5 text-sm font-semibold transition ${tab === t ? "text-fg" : "text-muted hover:text-fg"}`}>
            {label}{t === "questions" && answered > 0 && <span className="ml-1.5 rounded-full bg-[var(--color-accent)] px-1.5 text-[11px] ring-1 ring-[#1c1b19]">{answered}</span>}
            {tab === t && <span className="absolute inset-x-2 -bottom-px h-[3px] rounded-full bg-[var(--color-accent)] shadow-[0_0_0_1px_#1c1b19]" />}
          </button>
        ))}
      </div>
      <div className="mt-6">
        {tab === "overview" && <OverviewTab project={p} />}
        {tab === "requirements" && <RequirementsTab project={p} onOpenBrief={() => setTab("brief")} onBack={() => setTab("overview")} />}
        {tab === "brief" && <BriefTab key={p.draft?.updatedAt === undefined ? "none" : "draft"} project={p} />}
        {tab === "deliverables" && <Card><Deliverables project={p} /></Card>}
        {tab === "questions" && <QuestionsPanel project={p} />}
        {tab === "changes" && <ScopeChanges project={p} />}
        {tab === "quote" && <QuoteBuilder project={p} />}
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Workspace /></Suspense>;
}
