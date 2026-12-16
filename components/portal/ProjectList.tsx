"use client";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, CalendarDays, Search, UserRound } from "lucide-react";
import { useMemo, useState } from "react";
import { PROJECT_TYPE_LABEL } from "@/lib/core/types";
import { ago } from "@/lib/portal/api";
import { PROJECT_STATUSES, STATUS_LABEL, progressOf, statusLabel, type ProjectDoc, type ProjectStatus, type Role } from "@/lib/portal/types";
import { Empty, Progress, StatusBadge } from "./ui";

export function ProjectCard({ p, role, i = 0 }: { p: ProjectDoc; role: Role; i?: number }) {
  const reduce = useReducedMotion();
  const other = role === "client" ? p.freelancerName : p.clientName;
  return (
    <motion.article layout initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.35 }} whileHover={reduce ? undefined : { y: -4 }} className="glass relative flex cursor-pointer flex-col rounded-2xl p-4 focus-within:ring-2 focus-within:ring-[#1c1b19]/40 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{PROJECT_TYPE_LABEL[p.type]}</p>
          <h3 className="mt-1 font-display text-xl font-semibold leading-snug">{p.name}</h3>
        </div>
        <StatusBadge status={p.status} role={role} />
      </div>
      <div className="mt-4"><Progress value={progressOf(p)} /></div>
      <dl className="mt-4 space-y-1.5 text-sm text-muted">
        <div className="flex items-center gap-2"><UserRound size={15} /> <dt className="sr-only">{role === "client" ? "Freelancer" : "Client"}</dt><dd>{other ?? (role === "client" ? "Not assigned yet" : "No client attached")}</dd></div>
        {p.deadline && <div className="flex items-center gap-2"><CalendarDays size={15} /> <dt className="sr-only">Deadline</dt><dd>{p.deadline}</dd></div>}
      </dl>
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-3">
        <span className="text-xs text-muted">Updated {ago(p.updatedAt)}</span>
        <Link href={`/${role}/projects/${p.id}`} className="inline-flex items-center gap-1 text-sm font-semibold underline-offset-4 after:absolute after:inset-0 after:rounded-2xl after:content-[''] hover:underline focus-visible:outline-none" aria-label={`View ${p.name}`}>
          View project <ArrowUpRight size={15} />
        </Link>
      </div>
    </motion.article>
  );
}

type Sort = "updated" | "name" | "progress" | "created";

export function ProjectList({ projects, role, empty }: { projects: ProjectDoc[]; role: Role; empty: React.ReactNode }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | ProjectStatus>("all");
  const [sort, setSort] = useState<Sort>("updated");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const f = projects.filter((p) => (status === "all" || p.status === status) && (!s || `${p.name} ${p.description} ${p.clientName ?? ""} ${p.freelancerName ?? ""}`.toLowerCase().includes(s)));
    return f.sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : sort === "progress" ? progressOf(b) - progressOf(a) : sort === "created" ? b.createdAt - a.createdAt : b.updatedAt - a.updatedAt));
  }, [projects, q, status, sort]);

  if (!projects.length) return <>{empty}</>;
  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="field !pl-9" placeholder="Search projects" aria-label="Search projects" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="field !w-auto" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="all">All statuses</option>
          {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s, role) || STATUS_LABEL[s]}</option>)}
        </select>
        <select className="field !w-auto" aria-label="Sort projects" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="updated">Recently updated</option>
          <option value="created">Newest first</option>
          <option value="name">Name A to Z</option>
          <option value="progress">Most progress</option>
        </select>
      </div>
      {list.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout">{list.map((p, i) => <ProjectCard key={p.id} p={p} role={role} i={i} />)}</AnimatePresence>
        </div>
      ) : (
        <Empty title="No projects match" body="Try a different search or clear the status filter." action={<button className="btn-ghost" onClick={() => { setQ(""); setStatus("all"); }}>Clear filters</button>} />
      )}
    </div>
  );
}
