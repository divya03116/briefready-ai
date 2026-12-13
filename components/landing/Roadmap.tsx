"use client";
import { motion } from "framer-motion";
import {
  BarChart3, BellRing, FileSignature, GitCompareArrows, Globe2, Link2, Mic, Users, Wallet, type LucideIcon,
} from "lucide-react";

type Item = { icon: LucideIcon; t: string; d: string; big?: boolean };
type Phase = { id: string; label: string; note: string; items: Item[] };

const PHASES: Phase[] = [
  {
    id: "next",
    label: "Upcoming: next",
    note: "Building these first",
    items: [
      {
        icon: GitCompareArrows,
        t: "Scope change detector",
        d: "Compares a client's new message with the approved brief and drafts a change request with the extra time and cost.",
        big: true,
      },
      {
        icon: FileSignature,
        t: "Quote and agreement from the brief",
        d: "Turns an approved brief into a fixed-price quote with milestones and a PDF agreement.",
      },
      {
        icon: Mic,
        t: "Voice notes and chat imports",
        d: "Transcribes WhatsApp voice notes, email threads and call recordings.",
      },
    ],
  },
  {
    id: "then",
    label: "Upcoming: then",
    note: "After that",
    items: [
      {
        icon: Wallet,
        t: "Milestone payments",
        d: "Each payment is released when the client approves the matching deliverable.",
        big: true,
      },
      {
        icon: Link2,
        t: "Send deliverables to your tools",
        d: "Send deliverables to Notion, Trello, Jira or GitHub Issues, and keep the status in sync both ways.",
      },
      {
        icon: Users,
        t: "Agency workspaces",
        d: "Several freelancers under one account, with roles and a review step.",
      },
      {
        icon: Globe2,
        t: "More languages",
        d: "Briefs and the client portal in Hindi, Gujarati, Spanish and more.",
      },
    ],
  },
  {
    id: "later",
    label: "Upcoming: later",
    note: "On the list",
    items: [
      {
        icon: BarChart3,
        t: "Estimates from your past projects",
        d: "A suggested time and price range for a new brief.",
        big: true,
      },
      {
        icon: BellRing,
        t: "Mobile app and reminders",
        d: "Clients answer and approve from their phone, with nudges for waiting questions.",
      },
    ],
  },
];

export function Roadmap() {
  return (
    <section id="roadmap" className="relative py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="max-w-xl font-display text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">Upcoming features</h2>
          <p className="max-w-sm text-muted">
            None of this is live yet. These are the features coming next, in the order we expect to build them. What you see above works today.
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
                    <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">Upcoming</span>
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
