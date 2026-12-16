"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CalendarDays, MessageCircleQuestion, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { BriefReview } from "@/components/client/BriefReview";
import { ChangeDecision } from "@/components/client/ChangeDecision";
import { QuestionAnswer } from "@/components/client/QuestionAnswer";
import { QuoteReview } from "@/components/client/QuoteReview";
import { ActivityFeed } from "@/components/portal/ActivityFeed";
import { FileList, UploadButton } from "@/components/portal/Files";
import { usePortal } from "@/components/portal/PortalProvider";
import { Card, Empty, PageSkeleton, Progress, StatusBadge } from "@/components/portal/ui";
import { PROJECT_TYPE_LABEL } from "@/lib/core/types";
import { progressOf, waitingOnClient } from "@/lib/portal/types";

const ALL_TABS = ["Brief", "Questions", "Changes", "Quote", "Progress", "Files", "Activity"] as const;
type Tab = (typeof ALL_TABS)[number];

export default function ClientProject() {
  const { id } = useParams<{ id: string }>();
  const { project: find, ensure } = usePortal();
  const p = find(id);
  const [looked, setLooked] = useState(false);
  useEffect(() => {
    if (find(id)) return;
    let live = true;
    void ensure(id).finally(() => live && setLooked(true));
    return () => { live = false; };
  }, [id, find, ensure]);
  const [tab, setTab] = useState<Tab>(() => {
    const w = p ? waitingOnClient(p) : null;
    if (w?.quote) return "Quote";
    if (w?.changes) return "Changes";
    return p?.status === "awaiting_client" || p?.versions.length ? "Brief" : "Questions";
  });

  if (!p && !looked) return <PageSkeleton />;
  if (!p) return <Empty title="Project not found" body="It may have been removed, or it belongs to a different account." action={<Link href="/client/projects" className="btn-primary">Back to projects</Link>} />;
  const open = p.questions.filter((q) => q.status === "sent").length;
  const wait = waitingOnClient(p);
  const changes = [...(p.changeRequests ?? [])].sort((a, b) => b.createdAt - a.createdAt);
  const TABS = ALL_TABS.filter((t) => (t === "Changes" ? changes.length > 0 : t === "Quote" ? !!p.quote : true));

  return (
    <div>
      <Link href="/client/projects" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-fg"><ArrowLeft size={15} /> All projects</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{PROJECT_TYPE_LABEL[p.type]}</p>
          <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">{p.name}</h1>
          <p className="mt-1.5 text-sm text-muted">{p.freelancerName ? `Freelancer: ${p.freelancerName}` : "Waiting for a freelancer to pick this up"}</p>
        </div>
        <StatusBadge status={p.status} role="client" />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto]">
        <Progress value={progressOf(p)} />
        <div className="flex flex-wrap gap-4 text-sm text-muted">
          {p.deadline && <span className="inline-flex items-center gap-1.5"><CalendarDays size={15} /> {p.deadline}</span>}
          {p.budget && <span className="inline-flex items-center gap-1.5"><Wallet size={15} /> {p.budget}</span>}
        </div>
      </div>

      <div role="tablist" aria-label="Project sections" className="mt-6 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`relative whitespace-nowrap px-4 py-2.5 text-sm font-semibold transition ${tab === t ? "text-fg" : "text-muted hover:text-fg"}`}>
            {t}{t === "Questions" && open > 0 && <span className="ml-1.5 rounded-full bg-miss px-1.5 text-[11px] text-white">{open}</span>}{((t === "Changes" && wait.changes > 0) || (t === "Quote" && wait.quote > 0)) && <span className="ml-1.5 rounded-full bg-miss px-1.5 text-[11px] text-white">{t === "Changes" ? wait.changes : 1}</span>}
            {tab === t && <span className="absolute inset-x-2 -bottom-px h-[3px] rounded-full bg-[var(--color-accent)] shadow-[0_0_0_1px_#1c1b19]" />}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === "Brief" && <BriefReview project={p} />}
        {tab === "Questions" && (
          p.questions.length === 0 ? <Empty title="No questions yet" body="If your freelancer needs anything clarified, it will show up here." /> : (
            <ul className="space-y-3">{p.questions.map((q) => <QuestionAnswer key={q.id} project={p} q={q} />)}</ul>
          )
        )}
        {tab === "Changes" && <div className="space-y-4">{changes.map((c) => <ChangeDecision key={c.id} project={p} cr={c} />)}</div>}
        {tab === "Quote" && p.quote && <QuoteReview project={p} />}
        {tab === "Progress" && (
          <div className="space-y-4">
            <Card>
              <h2 className="font-display text-lg font-semibold">Deliverables</h2>
              {p.deliverables.length === 0 ? <p className="mt-2 text-sm text-muted">Your freelancer hasn&apos;t listed deliverables yet.</p> : (
                <ul className="mt-3 space-y-2">{p.deliverables.map((d) => (
                  <li key={d.id} className="flex items-center gap-2.5 text-sm"><input type="checkbox" checked={d.done} readOnly disabled aria-label={d.text} className="h-4 w-4 accent-[#1c1b19]" /> <span className={d.done ? "text-muted line-through" : ""}>{d.text}</span></li>
                ))}</ul>
              )}
            </Card>
            {p.request && <Card><h2 className="font-display text-lg font-semibold">Your original request</h2><p className="mt-2 whitespace-pre-wrap text-sm text-muted">{p.request}</p></Card>}
          </div>
        )}
        {tab === "Files" && (
          <div className="space-y-3"><UploadButton projectId={p.id} />{p.files.length ? <FileList project={p} /> : <Empty title="No files yet" body="Attach logos, photos or documents your freelancer will need." />}</div>
        )}
        {tab === "Activity" && <Card><ActivityFeed items={p.activity} /></Card>}
      </div>
      {open > 0 && tab !== "Questions" && tab !== "Brief" && (
        <button onClick={() => setTab("Questions")} className="fixed bottom-5 right-5 z-20 inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#1c1b19] bg-[var(--color-accent)] px-4 py-2.5 text-sm font-semibold shadow-[0_4px_0_#1c1b19]"><MessageCircleQuestion size={16} /> {open} question{open === 1 ? "" : "s"} for you</button>
      )}
    </div>
  );
}
