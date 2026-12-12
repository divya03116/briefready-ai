"use client";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion as useFramerReducedMotion } from "framer-motion";
import { Tilt } from "@/components/fx/Tilt";
import { Check, HelpCircle, Sparkles } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

/** The server cannot know the visitor's motion preference, so report "no preference" until after mount to keep server and browser output identical. */
function useReducedMotion() {
  const pref = useFramerReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted && !!pref;
}

/** The animated story on the left: a loose client message becomes a structured brief. */
function Art() {
  const reduce = useReducedMotion();
  const [stage, setStage] = useState(reduce ? 3 : 0);
  useEffect(() => {
    if (reduce) return setStage(3);
    const id = setInterval(() => setStage((s) => (s + 1) % 5), 1700);
    return () => clearInterval(id);
  }, [reduce]);

  const hl = (on: boolean, tone: "ok" | "warn", text: string) => (
    <span className={`rounded px-0.5 transition-colors duration-500 ${on ? (tone === "ok" ? "bg-ok/25 shadow-[inset_0_-2px_0_var(--color-ok)]" : "bg-[#f5c518]/50 shadow-[inset_0_-2px_0_#b97a00]") : ""}`}>{text}</span>
  );
  const rows: { tone: "ok" | "warn" | "miss"; label: string; text: string }[] = [
    { tone: "ok", label: "Confirmed", text: "Website for a bakery" },
    { tone: "ok", label: "Confirmed", text: "Menu and contact form" },
    { tone: "warn", label: "Unclear", text: "“Modern”: which examples?" },
    { tone: "miss", label: "Missing", text: "Hosting and domain owner" },
  ];
  const dot = { ok: "bg-ok", warn: "bg-[#b97a00]", miss: "bg-miss" };

  return (
    <div className="relative mx-auto mt-10 w-full max-w-md" aria-hidden>
      <Tilt max={6} className="rounded-2xl">
      <motion.div animate={reduce ? undefined : { y: [0, -6, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }} className="rounded-2xl border border-[#1c1b19] bg-white p-4 shadow-[6px_6px_0_#1c1b19]">
        <p className="text-xs font-medium text-muted">Message from client · 09:42</p>
        <p className="mt-2 text-[15px] leading-[1.8]">
          Hi, we need a {hl(stage >= 1, "warn", "modern")} {hl(stage >= 1, "ok", "website for our bakery")} {hl(stage >= 1, "warn", "quickly")}. It should {hl(stage >= 1, "ok", "show our menu")} and {hl(stage >= 1, "ok", "have a contact form")}. Budget {hl(stage >= 1, "warn", "around 15k")}.
        </p>
      </motion.div>
      </Tilt>

      <div className="relative mx-auto my-3 h-8 w-px bg-[#1c1b19]/25">
        <motion.span
          className="absolute left-1/2 top-0 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[var(--color-accent)] ring-2 ring-[#1c1b19]"
          animate={reduce ? { top: "100%" } : stage >= 1 ? { top: ["0%", "100%"] } : { top: "0%" }}
          transition={{ duration: 1, ease: "easeInOut" }}
        />
      </div>

      <Tilt max={6} className="rounded-2xl">
      <motion.div animate={reduce ? undefined : { y: [0, 7, 0] }} transition={{ duration: 7.5, repeat: Infinity, ease: "easeInOut", delay: 0.8 }} className="rounded-2xl border-[1.5px] border-[#1c1b19] bg-white p-4 text-[#1c1b19] shadow-[6px_6px_0_var(--color-accent)]">
        <div className="flex items-center justify-between">
          <p className="font-display text-sm font-semibold">Sunrise Bakery website</p>
          <span className="rounded-full bg-[var(--color-accent)] px-2 py-0.5 text-[10px] font-bold text-[#1c1b19]">BRIEF DRAFT</span>
        </div>
        <ul className="mt-3 space-y-2">
          <AnimatePresence initial={false}>
            {rows.map((r, i) =>
              stage >= 2 + (i > 1 ? 1 : 0) || reduce ? (
                <motion.li key={r.text} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ delay: reduce ? 0 : (i % 2) * 0.12 }} className="flex items-center gap-2.5 rounded-lg bg-[#f7f2e8] px-3 py-2 text-[13px]">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${dot[r.tone]}`} />
                  <span className="font-mono text-[10px] uppercase tracking-wide text-[#1c1b19]/55">{r.label}</span>
                  <span className="truncate">{r.text}</span>
                </motion.li>
              ) : null
            )}
          </AnimatePresence>
          {stage < 2 && !reduce && <li className="rounded-lg bg-[#f7f2e8] px-3 py-2 text-[13px] text-[#1c1b19]/55">Reading every phrase…</li>}
        </ul>
        <div className="mt-3 flex items-center gap-2 text-xs text-[#1c1b19]/70">
          {stage >= 4 || reduce ? <><Check size={14} className="text-ok" /> Ready to send to the client for approval</> : <><HelpCircle size={14} /> 3 questions drafted for the client</>}
        </div>
      </motion.div>
      </Tilt>
    </div>
  );
}

export function AuthShell({ children, heading, sub }: { children: ReactNode; heading?: string; sub?: string }) {
  const reduce = useReducedMotion();
  return (
    <div className="portal grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[#fbf5e4] p-10 lg:flex lg:flex-col lg:justify-between xl:p-14">
        <motion.div aria-hidden className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-[var(--color-accent)]/45 blur-3xl" animate={reduce ? undefined : { x: [0, 40, 0], y: [0, 30, 0] }} transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }} />
        <motion.div aria-hidden className="absolute -bottom-32 right-0 h-96 w-96 rounded-full bg-ok/20 blur-3xl" animate={reduce ? undefined : { x: [0, -30, 0], y: [0, -40, 0] }} transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }} />
        <div aria-hidden className="absolute inset-0 opacity-[0.5]" style={{ backgroundImage: "radial-gradient(#1c1b19 0.8px, transparent 0.8px)", backgroundSize: "26px 26px", maskImage: "radial-gradient(ellipse at 30% 40%, black 0%, transparent 70%)", WebkitMaskImage: "radial-gradient(ellipse at 30% 40%, black 0%, transparent 70%)" }} />
        <div className="relative">
          <Link href="/" className="flex items-center gap-2.5" aria-label="BriefReady home">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--color-accent)] shadow-[0_0_0_1.5px_#1c1b19]">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none"><path d="M6.5 8h11M6.5 11.5h7.5" stroke="#1c1b19" strokeWidth="2" strokeLinecap="round" /><circle cx="7.6" cy="16.2" r="1.4" fill="#2f7d63" /><circle cx="12" cy="16.2" r="1.4" fill="#b97a00" /><circle cx="16.4" cy="16.2" r="1.4" fill="#c2453d" /></svg>
            </span>
            <span className="font-display text-xl font-semibold">BriefReady</span>
          </Link>
          <h1 className="mt-14 max-w-md font-display text-5xl font-semibold leading-[1.02] tracking-tight xl:text-6xl">{heading ?? "Your projects deserve clarity."}</h1>
          <p className="mt-5 max-w-md text-lg text-muted">{sub ?? "Clients say what they need in their own words. Freelancers get a checked brief with every requirement quoted. Both sides approve the same document before work starts."}</p>
          <Art />
        </div>
        <p className="relative mt-10 text-sm text-muted">Confirmed, unclear and missing, all in one place.</p>
      </aside>
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-8 flex items-center gap-2 lg:hidden" aria-label="BriefReady home">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--color-accent)] shadow-[0_0_0_1.5px_#1c1b19]"><Sparkles size={18} /></span>
            <span className="font-display text-lg font-semibold">BriefReady</span>
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
}
