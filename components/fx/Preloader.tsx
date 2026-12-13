"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

/** First-visit intro: a counter runs to 100 while the 3D scene loads, then the curtain lifts. */
export function Preloader() {
  const [show, setShow] = useState(true);
  const [n, setN] = useState(0);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (sessionStorage.getItem("ideonix.intro") || reduced) {
      setShow(false);
      return;
    }
    sessionStorage.setItem("ideonix.intro", "1");
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 1300);
      setN(Math.round(100 * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
      else setTimeout(() => setShow(false), 250);
    };
    raf = requestAnimationFrame(tick);
    // Safety net: never block the page if animation frames are paused.
    const fallback = setTimeout(() => setShow(false), 2600);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(fallback);
    };
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[200] flex flex-col justify-between bg-ink p-6 sm:p-10"
          exit={{ clipPath: "inset(0 0 100% 0)" }}
          transition={{ duration: 0.85, ease: [0.76, 0, 0.24, 1] }}
          aria-hidden
        >
          <div className="flex justify-between font-mono text-xs text-muted">
            <span>IDEONIX</span>
            <span>BriefReady AI</span>
          </div>
          <div className="mx-auto w-full max-w-md">
            <div className="h-px w-full bg-line">
              <div className="h-px bg-gradient-to-r from-electric to-[var(--color-accent)]" style={{ width: `${n}%` }} />
            </div>
          </div>
          <div className="flex items-end justify-between">
            <p className="max-w-[16rem] text-sm text-muted">Loading the analysis scene.</p>
            <span className="font-display text-[clamp(4rem,14vw,10rem)] font-semibold leading-none tracking-[-0.06em] tabular-nums text-fg">
              {String(n).padStart(3, "0")}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
