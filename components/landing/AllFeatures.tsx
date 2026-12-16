"use client";
import { motion } from "framer-motion";
import { Check, FileSearch, Handshake, Inbox, Lock, UserRound, Briefcase, type LucideIcon } from "lucide-react";

type Group = { icon: LucideIcon; title: string; note: string; items: string[] };

const GROUPS: Group[] = [
  {
    icon: FileSearch,
    title: "Reading a client's message",
    note: "Works for both roles, and in the free studio",
    items: [
      "Sorts every point as Confirmed, Unclear or Missing",
      "Shows the client's exact words as evidence, and a point can't be Confirmed without them",
      "Finds budgets, dates and vague words like \"modern\", \"soon\" and \"nice\"",
      "Reads Hinglish: \"15 hazaar tak\", \"kal tak\", \"jaldi\"",
      "Asks the questions that change price or deadline first",
      "Writes an editable brief you can export as Markdown, text or PDF",
      "Turns confirmed points into a deliverables checklist",
      "Uses Gemini when it is switched on, and a built-in engine when it isn't",
    ],
  },
  {
    icon: Briefcase,
    title: "Freelancer portal",
    note: "Where the work happens",
    items: [
      "Create New Brief from a pasted message, an email or a sample",
      "Import a WhatsApp chat, an email thread or a call transcript",
      "Dictate with your microphone, or upload a voice note when Gemini is on",
      "My Projects with search and status filters, and take new client requests",
      "Requirements, Brief, Deliverables and Client questions for every project",
      "Scope changes: compare a new message with the approved brief and price only the new work",
      "Quote with milestones, and a PDF agreement",
      "AI Assistant, Saved Briefs and Settings",
    ],
  },
  {
    icon: UserRound,
    title: "Client portal",
    note: "Simple, and only about your projects",
    items: [
      "Submit a request in your own words, with attachments if you like",
      "See every project with its status and progress",
      "Read the brief, comment on a requirement, request changes or approve it",
      "Answer the freelancer's questions and see which requirement each belongs to",
      "Approve or decline change requests and quotes in one Approvals page",
      "Files, Settings and a clear record of what you approved and when",
    ],
  },
  {
    icon: Handshake,
    title: "One shared project",
    note: "Both sides always see the same thing",
    items: [
      "A request sent by a client shows up for the freelancer without a refresh",
      "Invite links give a client access to one project only",
      "Every brief is a numbered version, and an approved version never changes quietly",
      "Change requests become new deliverables without touching the approved brief",
      "Approvals and decisions are saved with the time they happened",
    ],
  },
  {
    icon: Lock,
    title: "Accounts and safety",
    note: "Checked on the server, not just in the page",
    items: [
      "Register as a client or a freelancer, sign in and sign out",
      "Each role is kept to its own pages and its own data",
      "A client can't open another client's project",
      "Demo accounts for both roles, in a private space with sample data",
      "Nothing in a demo reaches a real account",
    ],
  },
  {
    icon: Inbox,
    title: "Free studio",
    note: "No account needed",
    items: [
      "Paste a message and see the analysis straight away",
      "Edit the points and the brief",
      "Copy the questions as a WhatsApp or email reply",
      "Export the brief",
    ],
  },
];

export function AllFeatures() {
  return (
    <section id="all-features" className="relative py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <h2 className="max-w-2xl font-display text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">All the features in BriefReady</h2>
        <p className="mt-4 max-w-2xl text-muted">
          A feature only gets on this list once it works. Below is everything BriefReady can do today, grouped by who uses it, so you can see what you get before you sign up. Open a demo account to try any feature yourself.
        </p>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {GROUPS.map((g, i) => (
            <motion.article
              key={g.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ delay: (i % 3) * 0.07, duration: 0.5 }}
              className="glass rounded-3xl p-6"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-[var(--color-ink)]"><g.icon size={20} /></span>
                <div>
                  <h3 className="font-display text-lg font-semibold leading-tight">{g.title}</h3>
                  <p className="text-xs text-muted">{g.note}</p>
                </div>
              </div>
              <ul className="mt-5 space-y-2.5 text-sm">
                {g.items.map((it) => (
                  <li key={it} className="flex gap-2.5 leading-snug">
                    <Check size={16} className="mt-0.5 shrink-0 text-[#1f6a4e]" aria-hidden />
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
