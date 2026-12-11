"use client";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { useEffect, useState } from "react";

/** A soft light that trails the pointer, and a ring that grows over interactive elements. */
export function CursorGlow() {
  const x = useMotionValue(-200);
  const y = useMotionValue(-200);
  const sx = useSpring(x, { stiffness: 140, damping: 22, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 140, damping: 22, mass: 0.6 });
  const rx = useSpring(x, { stiffness: 600, damping: 40 });
  const ry = useSpring(y, { stiffness: 600, damping: 40 });
  const [hover, setHover] = useState(false);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduced) return;
    setEnabled(true);
    const move = (e: PointerEvent) => {
      x.set(e.clientX);
      y.set(e.clientY);
      const t = e.target as Element | null;
      setHover(!!t?.closest?.("a, button, [role='button'], summary, input, textarea, select, label"));
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [x, y]);

  if (!enabled) return null;
  return (
    <div className="cursor-glow no-print pointer-events-none fixed inset-0 z-[90]" aria-hidden>
      <motion.div
        style={{ x: sx, y: sy }}
        className="absolute -left-[180px] -top-[180px] h-[360px] w-[360px] rounded-full bg-[radial-gradient(circle,rgba(77,124,255,0.16),rgba(139,92,246,0.08)_40%,transparent_70%)]"
      />
      <motion.div
        style={{ x: rx, y: ry }}
        animate={{ scale: hover ? 1.8 : 1, opacity: hover ? 0.9 : 0.55 }}
        transition={{ type: "spring", stiffness: 300, damping: 24 }}
        className="absolute -left-3 -top-3 h-6 w-6 rounded-full border border-electric/70"
      />
    </div>
  );
}
