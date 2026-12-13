"use client";
import { motion } from "framer-motion";
import { ClipboardCheck, Copy, FileDown, Languages, ListOrdered, Quote, ShieldCheck, SplitSquareHorizontal } from "lucide-react";

const FEATURES = [
  { icon: Quote, t: "Exact source quotes", d: "Click any point and the client's exact words light up in their message.", span: "md:col-span-2" },
  { icon: SplitSquareHorizontal, t: "Side-by-side review", d: "Message on the left, points on the right. Click either side to find the match." },
  { icon: ShieldCheck, t: "Verified citations", d: "If the quote isn't in the message, the point can't be marked Confirmed." },
  { icon: ClipboardCheck, t: "Deliverables checklist", d: "Confirmed items become tasks; open items stay marked as to be confirmed." },
  { icon: ListOrdered, t: "Ranked questions", d: "Five to seven questions. The ones that change your price or deadline come first.", span: "md:col-span-2" },
  { icon: FileDown, t: "Markdown, text and PDF", d: "Export the edited brief, or print a clean PDF." },
  { icon: Copy, t: "Ready-to-send message", d: "Copy the questions as a WhatsApp or email reply." },
  { icon: Languages, t: "Hinglish and informal text", d: "\"Jaldi chahiye, budget thoda flexible hai\" gets read the way it was written.", span: "md:col-span-2" },
];

export function Features() {
  return (
    <section id="features" className="relative py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="max-w-xl font-display text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">What you get before you send a quote</h2>
          <p className="max-w-sm text-muted">The demo accounts need no sign-up. Drafts in the free studio stay in your browser, and the Gemini key stays on the server.</p>
        </div>
        <div className="mt-14 grid gap-4 md:grid-cols-4">
          {FEATURES.map((f, i) => (
            <motion.article
              key={f.t}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ delay: (i % 4) * 0.06, duration: 0.6 }}
              className={`glass group relative overflow-hidden rounded-3xl p-6 ${f.span ?? ""}`}
            >
              <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-violet/0 blur-3xl transition-colors duration-500 group-hover:bg-violet/25" />
              <f.icon className="text-electric" size={22} />
              <h3 className="mt-8 font-display text-lg font-medium text-fg">{f.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.d}</p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
