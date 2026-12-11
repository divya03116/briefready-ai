"use client";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { useRef, useState } from "react";
import { RotateCcw } from "lucide-react";

const CARDS = [
  {
    kind: "Confirmed",
    color: "#34d399",
    tone: "chip-confirmed",
    count: 4,
    rule: "The client said it clearly. It goes straight into the brief.",
    example: "“have a contact form”",
    result: "Contact form added to the deliverables checklist.",
  },
  {
    kind: "Unclear",
    color: "#fbbf24",
    tone: "chip-unclear",
    count: 3,
    rule: "The client brought it up, but it could mean more than one thing.",
    example: "“quickly”",
    result: "Question: What is the required launch date?",
  },
  {
    kind: "Missing",
    color: "#fb7185",
    tone: "chip-missing",
    count: 4,
    rule: "Something every project like this needs that the client never mentioned.",
    example: "No mention of hosting",
    result: "Question: Who will provide hosting and the domain?",
  },
];

function TiltCard({ c, i }: { c: (typeof CARDS)[number]; i: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], [8, -8]), { stiffness: 200, damping: 20 });
  const ry = useSpring(useTransform(mx, [0, 1], [-10, 10]), { stiffness: 200, damping: 20 });
  const glow = useTransform([mx, my] as never, ([x, y]: number[]) => `radial-gradient(420px circle at ${x * 100}% ${y * 100}%, ${c.color}33, transparent 60%)`);
  const [flipped, setFlipped] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ delay: i * 0.12, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className="flip h-[360px]"
    >
      <motion.div
        ref={ref}
        style={{ rotateX: rx, rotateY: ry, transformPerspective: 1000 }}
        onPointerMove={(e) => {
          const r = ref.current!.getBoundingClientRect();
          mx.set((e.clientX - r.left) / r.width);
          my.set((e.clientY - r.top) / r.height);
        }}
        onPointerLeave={() => {
          mx.set(0.5);
          my.set(0.5);
        }}
        className="h-full"
      >
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          aria-pressed={flipped}
          aria-label={`${c.kind}: ${flipped ? "show the rule" : "show an example"}`}
          className={`flip-inner block h-full w-full text-left ${flipped ? "is-flipped" : ""}`}
        >
          <div className="flip-face glass relative h-full overflow-hidden rounded-3xl p-7">
            <motion.div className="pointer-events-none absolute inset-0" style={{ background: glow }} />
            <div className="relative flex h-full flex-col">
              <div className="flex items-center justify-between">
                <span className={`chip ${c.tone}`}>
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: c.color }} />
                  {c.kind}
                </span>
                <span className="font-display text-5xl font-semibold" style={{ color: c.color }}>
                  {c.count}
                </span>
              </div>
              <p className="mt-auto font-display text-2xl leading-snug text-fg">{c.rule}</p>
              <p className="mt-5 text-sm text-muted">Select to see an example from the bakery request</p>
            </div>
          </div>
          <div className="flip-face flip-back glass flex h-full flex-col rounded-3xl p-7" style={{ boxShadow: `inset 0 0 0 1px ${c.color}55` }}>
            <p className="text-sm text-muted">The client wrote</p>
            <p className="mt-2 font-display text-2xl text-fg">{c.example}</p>
            <div className="my-6 h-px bg-line" />
            <p className="text-sm text-muted">BriefReady produces</p>
            <p className="mt-2 text-lg leading-relaxed" style={{ color: c.color }}>
              {c.result}
            </p>
            <span className="mt-auto inline-flex items-center gap-1.5 text-sm text-muted">
              <RotateCcw size={14} /> Select to turn back
            </span>
          </div>
        </button>
      </motion.div>
    </motion.div>
  );
}

export function Verdicts() {
  return (
    <section id="verdicts" className="relative py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">Three verdicts. No guessing.</h2>
          <p className="mt-4 text-lg text-muted">
            Every requirement lands in exactly one group, and each one points back to the client&apos;s own words. Select a card to see it applied.
          </p>
        </div>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {CARDS.map((c, i) => (
            <TiltCard key={c.kind} c={c} i={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
