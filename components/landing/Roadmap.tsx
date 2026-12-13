"use client";
import { motion } from "framer-motion";
import {
  BarChart3, BellRing, FileSignature, GitCompareArrows, Globe2, KeyRound, Link2, Mic, Users, Wallet, type LucideIcon,
} from "lucide-react";

type Item = { icon: LucideIcon; t: string; d: string; big?: boolean };
type Phase = { id: string; label: string; note: string; items: Item[] };

const PHASES: Phase[] = [
  {
    id: "next",
    label: "Up next",
    note: "Building these first",
    items: [
      {
        icon: GitCompareArrows,
        t: "Scope change detector",
        d: "A client sends a new message after the brief is approved. BriefReady compares it with the approved version, flags what is new, and drafts a change request with the extra time and cost.",
        big: true,
      },
      {
        icon: FileSignature,
        t: "Quote and agreement from the brief",
        d: "Turn an approved brief into a fixed-price quote with milestones and a PDF agreement. The client signs it in their portal.",
      },
      {
        icon: Mic,
        t: "Voice notes and chat imports",
        d: "Forward a WhatsApp voice note, an email thread or a call recording. It gets transcribed and read like any other client message.",
      },
    ],
  },
  {
    id: "then",
    label: "Then",
    note: "Planned after that",
    items: [
      {
        icon: Wallet,
        t: "Milestone payments",
        d: "Tie each payment to a deliverable. The client pays into the milestone, and it releases when they approve the work.",
        big: true,
      },
      {
        icon: Link2,
        t: "Send deliverables to your tools",
        d: "Push the checklist to Notion, Trello, Jira or GitHub Issues, and keep the status in sync both ways.",
      },
      {
        icon: Users,
        t: "Agency workspaces",
        d: "Several freelancers under one account, with roles, a shared client list and a review step before a brief goes out.",
      },
      {
        icon: Globe2,
        t: "More languages",
        d: "Briefs and the client portal in Hindi, Gujarati, Spanish and more, with the client's own words kept as written.",
      },
    ],
  },
  {
    id: "later",
    label: "Later",
    note: "On the list",
    items: [
      {
        icon: BarChart3,
        t: "Estimates from your past projects",
        d: "After a few finished jobs, BriefReady suggests a time and price range for a new brief based on what similar ones took.",
        big: true,
      },
      {
        icon: BellRing,
        t: "Mobile app and reminders",
        d: "Clients answer questions and approve from their phone. Nudges go out when a question has been waiting for days.",
      },
      {
        icon: KeyRound,
        t: "Public API and webhooks",
        d: "Create briefs and read approvals from your own systems, with signed webhooks for every status change.",
      },
    ],
  },
];

export function Roadmap() {
  return (
    <section id="roadmap" className="relative py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="max-w-xl font-display text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">What we&apos;re building next</h2>
          <p className="max-w-sm text-muted">
            None of this is live yet. It&apos;s the plan, in the order we expect to build it. What you see above is what works today.
          </p>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {PHASES.map((p, pi) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ delay: pi * 0.08, duration: 0.6 }}
              className="flex flex-col gap-4"
            >
              <div className="flex items-center justify-between rounded-2xl border border-line bg-white px-4 py-3">
                <span className="font-display text-lg font-semibold">{p.label}</span>
                <span className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${pi === 0 ? "border-fg/40 bg-[var(--color-accent)]/60 text-fg" : "border-line text-muted"}`}>{p.note}</span>
              </div>
              {p.items.map((f) => (
                <article key={f.t} className={`glass group relative overflow-hidden rounded-3xl p-6 ${f.big ? "lg:min-h-[15rem]" : ""}`}>
                  <div className="flex items-center justify-between">
                    <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-[var(--color-ink)] text-fg transition group-hover:bg-[var(--color-accent)]">
                      <f.icon size={20} />
                    </span>
                    <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">Planned</span>
                  </div>
                  <h3 className="mt-6 font-display text-lg font-medium text-fg">{f.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{f.d}</p>
                </article>
              ))}
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
