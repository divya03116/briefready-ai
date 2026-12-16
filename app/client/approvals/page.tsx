"use client";
import Link from "next/link";
import { BadgeCheck, GitCompareArrows, Receipt, Undo2 } from "lucide-react";
import { rupees } from "@/components/portal/changeKinds";
import { usePortal } from "@/components/portal/PortalProvider";
import { Card, Empty, PageHeader } from "@/components/portal/ui";
import { dateLabel } from "@/lib/portal/api";

interface Row { key: string; at: number; ok: boolean; title: string; text: string; href: string; icon: "brief" | "change" | "quote" }

export default function Approvals() {
  const { projects } = usePortal();

  const waiting = projects.flatMap((p) => {
    const rows: { key: string; p: typeof p; kind: string; text: string; cta: string; icon: Row["icon"]; at: number }[] = [];
    const v = p.versions[p.versions.length - 1];
    if (p.status === "awaiting_client" && v) rows.push({ key: `b${p.id}`, p, kind: "Brief", text: `Version ${v.version} from ${v.submittedBy}`, cta: "Review and decide", icon: "brief", at: v.createdAt });
    for (const c of p.changeRequests ?? []) if (c.status === "sent") rows.push({ key: c.id, p, kind: `Change request ${c.number}`, text: `${rupees(c.cost)} extra, about ${c.days} working day${c.days === 1 ? "" : "s"}`, cta: "Review change", icon: "change", at: c.sentAt ?? c.createdAt });
    if (p.quote?.status === "sent") rows.push({ key: `q${p.id}`, p, kind: `Quote ${p.quote.revision}`, text: `${rupees(p.quote.total)} fixed price`, cta: "Review quote", icon: "quote", at: p.quote.sentAt ?? p.quote.createdAt });
    return rows;
  }).sort((a, b) => b.at - a.at);

  const history: Row[] = projects.flatMap((p) => [
    ...p.versions.filter((v) => v.decidedAt).map((v): Row => ({ key: `${p.id}-v${v.version}`, at: v.decidedAt!, ok: v.status === "approved", icon: "brief", title: `${p.name} · brief version ${v.version}`, text: `${v.status === "approved" ? "Approved" : "Changes requested"} by ${v.decidedBy ?? "you"}`, href: `/client/projects/${p.id}` })),
    ...(p.changeRequests ?? []).filter((c) => c.decidedAt).map((c): Row => ({ key: c.id, at: c.decidedAt!, ok: c.status === "approved", icon: "change", title: `${p.name} · change request ${c.number}`, text: `${c.status === "approved" ? "Approved" : "Declined"} · ${rupees(c.cost)}`, href: `/client/projects/${p.id}` })),
    ...(p.quote?.decidedAt && p.quote.status !== "sent" ? [{ key: `${p.id}-q${p.quote.revision}`, at: p.quote.decidedAt, ok: p.quote.status === "accepted", icon: "quote" as const, title: `${p.name} · quote ${p.quote.revision}`, text: `${p.quote.status === "accepted" ? `Accepted by ${p.quote.signedName}` : "Declined"} · ${rupees(p.quote.total)}`, href: `/client/projects/${p.id}` }] : []),
  ]).sort((a, b) => b.at - a.at);

  const ICON = { brief: BadgeCheck, change: GitCompareArrows, quote: Receipt };

  return (
    <div>
      <PageHeader title="Approvals" subtitle="Approve a brief, a change or a quote when it matches what you want, or ask for something different. Every decision is recorded with the date and time." />
      <h2 className="mb-3 font-display text-xl font-semibold">Waiting for you</h2>
      {waiting.length === 0 ? <Empty title="Nothing waiting" body="When your freelancer sends a brief, a change request or a quote, you can approve it here." /> : (
        <div className="space-y-3">
          {waiting.map((w) => {
            const Icon = ICON[w.icon];
            return (
              <Card key={w.key} className="flex flex-wrap items-center gap-4 !border-[#1c1b19] bg-[#fffaf0]">
                <Icon size={22} className="shrink-0" />
                <div className="min-w-0 flex-1"><p className="font-display text-lg font-semibold">{w.p.name} · {w.kind}</p><p className="text-sm text-muted">{w.text}</p></div>
                <Link href={`/client/projects/${w.p.id}`} className="btn-primary text-sm">{w.cta}</Link>
              </Card>
            );
          })}
        </div>
      )}
      <h2 className="mb-3 mt-9 font-display text-xl font-semibold">Decision history</h2>
      {history.length === 0 ? <p className="text-sm text-muted">No decisions yet.</p> : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {history.map((h) => (
            <li key={h.key} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
              {h.ok ? <BadgeCheck className="text-ok" size={20} /> : <Undo2 className="text-miss" size={20} />}
              <div className="min-w-0 flex-1"><p className="font-medium">{h.title}</p><p className="text-sm text-muted">{h.text} · {dateLabel(h.at)}</p></div>
              <Link href={h.href} className="text-sm font-semibold underline underline-offset-4">Open</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
