"use client";
import { motion } from "framer-motion";
import { FileSignature, GitCompareArrows, Mic, type LucideIcon } from "lucide-react";

type Item = { icon: LucideIcon; t: string; d: string };

const FEATURES: Item[] = [
  {
    icon: GitCompareArrows,
    t: "Scope change detector",
    d: "Paste a client's new message. BriefReady compares it with the approved brief, shows what is new or changed, and drafts a change request with the extra time and cost.",
  },
  {
    icon: FileSignature,
    t: "Quote and agreement from the brief",
    d: "Turns an approved brief into a fixed-price quote with milestones. The client accepts it online, and both sides can download the PDF agreement.",
  },
  {
    icon: Mic,
    t: "Voice notes and chat imports",
    d: "Import a WhatsApp chat, an email thread or a call transcript, dictate with your microphone, or upload a voice note. Hindi, English and Hinglish are all read.",
  },
];

export function Roadmap() {
  return (
    <section id="roadmap" className="relative py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="max-w-xl font-display text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">New features are live now</h2>
          <p className="max-w-sm text-muted">Three tools for the work that starts after a brief is approved. Try them in the demo.</p>
        </div>

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.article
              key={f.t}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ delay: i * 0.08, duration: 0.6 }}
              className="glass group relative overflow-hidden rounded-3xl p-6 lg:min-h-[15rem]"
            >
              <div className="flex items-center justify-between">
                <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-[var(--color-ink)] text-fg transition group-hover:bg-[var(--color-accent)]">
                  <f.icon size={20} />
                </span>
                <span className="rounded-full border border-ok/50 bg-ok/12 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#1f6a4e]">Live now</span>
              </div>
              <h3 className="mt-6 font-display text-lg font-medium text-fg">{f.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.d}</p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
