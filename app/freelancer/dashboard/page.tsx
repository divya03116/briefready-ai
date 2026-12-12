"use client";
import { Magnetic } from "@/components/fx/Tilt";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, Inbox, PenLine, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { ActivityFeed } from "@/components/portal/ActivityFeed";
import { usePortal } from "@/components/portal/PortalProvider";
import { Card, Empty, PageHeader, Stat } from "@/components/portal/ui";
import { useToast } from "@/components/studio/Toast";
import { PROJECT_TYPE_LABEL } from "@/lib/core/types";
import { ago } from "@/lib/portal/api";

function Mix({ points }: { points: { confirmed: number; unclear: number; missing: number } }) {
  const total = points.confirmed + points.unclear + points.missing || 1;
  const seg = [["confirmed", "bg-ok"], ["unclear", "bg-[#e0a800]"], ["missing", "bg-miss"]] as const;
  return (
    <div className="flex h-3 overflow-hidden rounded-full bg-fg/10" role="img" aria-label={`${points.confirmed} confirmed, ${points.unclear} unclear, ${points.missing} missing`}>
      {seg.map(([k, c]) => <div key={k} title={`${points[k]} ${k}`} className={`${c} transition-all hover:brightness-110`} style={{ width: `${(points[k] / total) * 100}%` }} />)}
    </div>
  );
}

export default function FreelancerDashboard() {
  const { user, projects, inbox, act } = usePortal();
  const notify = useToast();
  const reduce = useReducedMotion();
  const [claiming, setClaiming] = useState<string | null>(null);

  const s = useMemo(() => {
    const briefs = projects.filter((p) => p.review || p.versions.length).length;
    const active = projects.filter((p) => p.status !== "completed").length;
    const done = projects.filter((p) => p.status === "completed").length;
    const waiting = projects.reduce((n, p) => n + p.questions.filter((q) => q.status === "sent").length, 0);
    const toResolve = projects.reduce((n, p) => n + p.questions.filter((q) => q.status === "answered").length, 0);
    return { briefs, active, done, waiting, toResolve };
  }, [projects]);
  const activity = useMemo(() => projects.flatMap((p) => p.activity.map((a) => ({ ...a, project: p.name }))).sort((a, b) => b.at - a.at).slice(0, 8), [projects]);
  const mixes = projects.filter((p) => p.review).slice(0, 6).map((p) => ({ p, c: p.review!.points.reduce((a, x) => ({ ...a, [x.label]: a[x.label] + 1 }), { confirmed: 0, unclear: 0, missing: 0 }) }));

  const claim = async (id: string, name: string) => {
    setClaiming(id);
    try { await act(id, { action: "claim" }); notify(`You took “${name}”. Start with the analysis.`); } catch { /* toast */ } finally { setClaiming(null); }
  };

  return (
    <div>
      <PageHeader
        eyebrow={user.headline ?? "Freelancer workspace"}
        title={`Good to see you, ${user.name.split(" ")[0]}`}
        subtitle="Turn messy requests into briefs both sides agree on."
        action={
          <motion.div animate={reduce ? undefined : { y: [0, -3, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}>
            <Magnetic><Link href="/freelancer/new" className="btn-primary btn-pulse text-base"><Sparkles size={18} /> Create New Brief</Link></Magnetic>
          </motion.div>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat i={0} label="Briefs created" value={s.briefs} />
        <Stat i={1} label="Active projects" value={s.active} tone="ok" />
        <Stat i={2} label="Completed" value={s.done} />
        <Stat i={3} label="Awaiting client" value={s.waiting} tone={s.waiting ? "warn" : "plain"} hint="Questions sent, no answer yet" />
        <Stat i={4} label="Answers to review" value={s.toResolve} tone={s.toResolve ? "accent" : "plain"} hint="Client replied, not resolved" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <section aria-labelledby="inbox-h">
            <h2 id="inbox-h" className="mb-3 flex items-center gap-2 font-display text-xl font-semibold"><Inbox size={20} /> Incoming requests {inbox.length > 0 && <span className="rounded-full bg-miss px-2 text-xs font-bold text-white">{inbox.length}</span>}</h2>
            {inbox.length === 0 ? <Empty title="No new requests" body="Requests that clients submit without a freelancer show up here for you to take on." /> : (
              <div className="space-y-3">
                {inbox.map((r) => (
                  <Card key={r.id} className="flex flex-wrap items-start gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-lg font-semibold">{r.name}</p>
                      <p className="text-xs text-muted">{PROJECT_TYPE_LABEL[r.type]} · from {r.clientName} · {ago(r.createdAt)}{r.deadline ? ` · by ${r.deadline}` : ""}{r.budget ? ` · ${r.budget}` : ""}</p>
                      <p className="mt-2 line-clamp-3 text-sm text-muted">{r.description}</p>
                    </div>
                    <button className="btn-primary text-sm" disabled={claiming === r.id} onClick={() => claim(r.id, r.name)}><Check size={15} /> Take this request</button>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="mix-h">
            <h2 id="mix-h" className="mb-3 font-display text-xl font-semibold">How clear are your requests?</h2>
            <Card>
              {mixes.length === 0 ? <p className="text-sm text-muted">Analyse a request and you&apos;ll see how much of it was confirmed, unclear or missing.</p> : (
                <>
                  <ul className="space-y-4">
                    {mixes.map(({ p, c }) => (
                      <li key={p.id}>
                        <div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><Link href={`/freelancer/projects/${p.id}`} className="truncate font-medium underline-offset-4 hover:underline">{p.name}</Link><span className="shrink-0 font-mono text-xs text-muted">{c.confirmed} / {c.unclear} / {c.missing}</span></div>
                        <Mix points={c} />
                      </li>
                    ))}
                  </ul>
                  <p className="mt-4 flex flex-wrap gap-4 text-xs text-muted"><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-ok" /> Confirmed</span><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#e0a800]" /> Unclear</span><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-miss" /> Missing</span></p>
                </>
              )}
            </Card>
          </section>
        </div>

        <section aria-labelledby="fa-h">
          <h2 id="fa-h" className="mb-3 font-display text-xl font-semibold">Recent activity</h2>
          <Card><ActivityFeed items={activity} empty="Activity from your projects will show up here." /></Card>
          {projects.length === 0 && <div className="mt-4"><Empty title="No projects yet" action={<Link href="/freelancer/new" className="btn-primary"><PenLine size={16} /> Create your first brief</Link>} /></div>}
          {projects.length > 0 && <Link href="/freelancer/projects" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-4">All projects <ArrowRight size={14} /></Link>}
        </section>
      </div>
    </div>
  );
}
