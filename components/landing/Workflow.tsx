"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const WorkflowScene = dynamic(() => import("@/components/three/WorkflowScene"), { ssr: false });

/* Kept in sync with the stations in WorkflowScene. */
const STAGES = [
  { t: "Client request", d: "Paste the message and pick website, mobile app or general. The text is only ever read as data. Anything in it that looks like an instruction is ignored." },
  { t: "AI analysis", d: "Fixed rules catch more than 80 vague words, dates and budgets. Then Gemini suggests requirements, and Zod checks the shape of its answer." },
  { t: "Quote verification", d: "Each quote is looked up in the original message. If it can't be found, the point can't be marked Confirmed." },
  { t: "Review", d: "You can change labels, edit, add or delete points next to the highlighted message. Nothing goes into the brief until you've seen it." },
  { t: "Final brief", d: "A fixed template builds the brief from Confirmed points only, plus a deliverables checklist and a ranked list of questions." },
];

export function Workflow() {
  const root = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [auto, setAuto] = useState(true);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      progress.current = 1;
      setAuto(false);
      setActive(STAGES.length - 1);
      return;
    }
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add("(min-width: 900px)", () => {
        setAuto(false);
        ScrollTrigger.create({
          trigger: el,
          start: "top top",
          end: "+=2800",
          pin: ".wf-pin",
          scrub: 0.8,
          onUpdate: (self) => {
            progress.current = self.progress;
            setActive(Math.round(self.progress * (STAGES.length - 1)));
          },
        });
      });
      mm.add("(max-width: 899px)", () => setAuto(true));
    }, el);
    return () => ctx.revert();
  }, []);

  // On small screens the scene runs by itself; follow it for the caption.
  useEffect(() => {
    if (!auto) return;
    const id = setInterval(() => setActive(Math.round(progress.current * (STAGES.length - 1))), 250);
    return () => clearInterval(id);
  }, [auto]);

  return (
    <section id="workflow" ref={root} className="relative">
      <div className="wf-pin flex min-h-[100svh] flex-col justify-center py-20">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="max-w-2xl font-display text-3xl font-semibold leading-tight sm:text-5xl">From message to brief in five steps</h2>
            <p className="max-w-sm text-muted">The AI suggests, the code checks, and you decide. Scroll to follow a message through.</p>
          </div>

          <div className="glass relative mt-8 h-[340px] overflow-hidden rounded-[2rem] sm:h-[420px] lg:h-[min(56vh,520px)]">
            <div className="bg-grid pointer-events-none absolute inset-0" />
            <WorkflowScene progress={progress} auto={auto} />
          </div>

          <ol className="mt-6 grid gap-3 md:grid-cols-5">
            {STAGES.map((s, i) => (
              <li
                key={s.t}
                aria-current={active === i ? "step" : undefined}
                className={`rounded-2xl border p-4 transition-colors duration-500 ${
                  active === i ? "border-fg/40 bg-[var(--color-accent)]/25" : "border-line bg-transparent"
                } ${active === i ? "" : "max-md:hidden"}`}
              >
                <div className="flex items-center gap-2 text-sm">
                  <span className={`grid h-5 w-5 place-items-center rounded-full font-mono text-[10px] ${active >= i ? "bg-[var(--color-accent)] text-fg" : "border border-line text-muted"}`}>
                    {i + 1}
                  </span>
                  <span className={active === i ? "font-medium text-fg" : "text-muted"}>{s.t}</span>
                </div>
                <p className={`mt-2 text-[13px] leading-relaxed text-muted transition-opacity duration-500 ${active === i ? "opacity-100" : "md:opacity-50"}`}>{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
