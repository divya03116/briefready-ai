"use client";
import { motion } from "framer-motion";

/* Input → rules → model → verifier → verdicts, drawn as a small network with signals flowing left to right. */
const LAYERS = [
  { x: 20, ys: [30, 60, 90] },
  { x: 85, ys: [20, 50, 80, 110] },
  { x: 150, ys: [35, 65, 95] },
  { x: 215, ys: [30, 60, 90] },
];
const OUT = ["#34d399", "#fbbf24", "#fb7185"];

export function ProcessingViz({ stage }: { stage: number }) {
  const edges: { x1: number; y1: number; x2: number; y2: number; l: number }[] = [];
  LAYERS.slice(0, -1).forEach((L, li) =>
    L.ys.forEach((y1) => LAYERS[li + 1].ys.forEach((y2) => edges.push({ x1: L.x, y1, x2: LAYERS[li + 1].x, y2, l: li })))
  );
  return (
    <svg viewBox="0 0 235 125" className="h-auto w-full max-w-[260px]" aria-hidden>
      <defs>
        <linearGradient id="pv" x1="0" x2="1">
          <stop offset="0" stopColor="#4d7cff" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      {edges.map((e, i) => (
        <g key={i}>
          <line {...e} stroke="rgba(148,163,255,0.15)" strokeWidth="0.8" />
          {e.l <= stage && (
            <motion.line
              {...e}
              stroke="url(#pv)"
              strokeWidth="1.2"
              strokeDasharray="4 60"
              initial={{ strokeDashoffset: 64 }}
              animate={{ strokeDashoffset: 0 }}
              transition={{ duration: 1.1, repeat: Infinity, ease: "linear", delay: (i % 5) * 0.18 }}
            />
          )}
        </g>
      ))}
      {LAYERS.map((L, li) =>
        L.ys.map((y, yi) => {
          const active = li <= stage + 1;
          const fill = li === LAYERS.length - 1 ? OUT[yi] : "url(#pv)";
          return (
            <motion.circle
              key={`${li}-${yi}`}
              cx={L.x}
              cy={y}
              r={li === LAYERS.length - 1 ? 6 : 4.5}
              fill={active ? fill : "#1a2142"}
              animate={active ? { scale: [1, 1.25, 1] } : { scale: 1 }}
              transition={{ duration: 1.4, repeat: Infinity, delay: yi * 0.2 + li * 0.1 }}
              style={{ transformOrigin: `${L.x}px ${y}px` }}
            />
          );
        })
      )}
    </svg>
  );
}
