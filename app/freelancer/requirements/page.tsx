"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { usePortal } from "@/components/portal/PortalProvider";
import { Empty, PageHeader } from "@/components/portal/ui";
import { CATEGORY_LABEL, type Label } from "@/lib/core/types";

const LABELS = [["all", "All"], ["confirmed", "Confirmed"], ["unclear", "Unclear"], ["missing", "Missing"]] as const;

export default function Requirements() {
  const { projects } = usePortal();
  const [label, setLabel] = useState<"all" | Label>("all");
  const [q, setQ] = useState("");
  const [pid, setPid] = useState("all");
  const rows = useMemo(() => projects.filter((p) => p.review && (pid === "all" || p.id === pid)).flatMap((p) => p.review!.points.map((pt) => ({ p, pt }))).filter(({ pt }) => (label === "all" || pt.label === label) && (!q || `${pt.title} ${pt.quote ?? ""} ${pt.note ?? ""}`.toLowerCase().includes(q.toLowerCase()))), [projects, label, q, pid]);
  const analysed = projects.filter((p) => p.review);

  return (
    <div>
      <PageHeader title="Requirements" subtitle="Every point from every analysis, with the client's own words quoted. Open a project to edit its points." />
      {analysed.length === 0 ? <Empty title="Nothing analysed yet" body="Create a brief and the requirements it finds will be collected here." action={<Link href="/freelancer/new" className="btn-primary">Create New Brief</Link>} /> : (
        <>
          <div className="mb-5 flex flex-wrap gap-3">
            <input className="field !w-auto min-w-[220px] flex-1" placeholder="Search requirements" aria-label="Search requirements" value={q} onChange={(e) => setQ(e.target.value)} />
            <select className="field !w-auto" aria-label="Project" value={pid} onChange={(e) => setPid(e.target.value)}><option value="all">All projects</option>{analysed.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            <div className="flex gap-1.5" role="tablist" aria-label="Filter by label">
              {LABELS.map(([id, text]) => <button key={id} role="tab" aria-selected={label === id} onClick={() => setLabel(id)} className={`rounded-full border-[1.5px] px-3 py-1.5 text-sm font-semibold ${label === id ? "border-[#1c1b19] bg-[var(--color-accent)]" : "border-fg/20 bg-white text-muted"}`}>{text}</button>)}
            </div>
          </div>
          <p className="mb-3 text-sm text-muted" role="status">{rows.length} requirement{rows.length === 1 ? "" : "s"}</p>
          <ul className="space-y-2.5">
            {rows.map(({ p, pt }) => (
              <li key={`${p.id}-${pt.id}`} className="rounded-2xl border border-line bg-white p-4">
                <div className="flex flex-wrap items-center gap-2"><span className={`chip chip-${pt.label}`}>{pt.label.toUpperCase()}</span><span className="chip chip-neutral">{CATEGORY_LABEL[pt.category]}</span><Link href={`/freelancer/projects/${p.id}?tab=requirements`} className="ml-auto text-xs font-semibold underline underline-offset-4">{p.name}</Link></div>
                <p className="mt-2 font-medium">{pt.title}</p>
                {pt.quote && <p className="mt-1 border-l-2 border-fg/25 pl-2.5 text-sm italic text-muted">“{pt.quote}”</p>}
                {pt.note && <p className="mt-1 text-sm text-[#8a5a00]">{pt.note}</p>}
                {pt.question && pt.label !== "confirmed" && <p className="mt-1 text-sm text-muted">Ask: {pt.question}</p>}
              </li>
            ))}
          </ul>
          {rows.length === 0 && <Empty title="No requirements match" />}
        </>
      )}
    </div>
  );
}
