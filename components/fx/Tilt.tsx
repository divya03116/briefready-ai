"use client";
import { motion, useMotionValue, useMotionTemplate, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { useEffect, useState, type ReactNode } from "react";

/** True only on devices with a real hover pointer, and only after mount so server and browser output match. */
function useFinePointer() {
  const [fine, setFine] = useState(false);
  useEffect(() => setFine(window.matchMedia("(hover: hover) and (pointer: fine)").matches), []);
  return fine;
}

/** A card that leans toward the pointer in 3D and catches a soft highlight. Plain static box for touch devices and reduced motion. */
export function Tilt({ children, className = "", max = 7, glare = true }: { children: ReactNode; className?: string; max?: number; glare?: boolean }) {
  const reduce = useReducedMotion();
  const fine = useFinePointer();
  const px = useMotionValue(0.5), py = useMotionValue(0.5);
  const sx = useSpring(px, { stiffness: 180, damping: 18 }), sy = useSpring(py, { stiffness: 180, damping: 18 });
  const rotateY = useTransform(sx, [0, 1], [-max, max]);
  const rotateX = useTransform(sy, [0, 1], [max, -max]);
  const gx = useTransform(sx, (v) => `${v * 100}%`), gy = useTransform(sy, (v) => `${v * 100}%`);
  const shine = useMotionTemplate`radial-gradient(260px circle at ${gx} ${gy}, rgb(255 255 255 / 0.55), transparent 60%)`;
  if (reduce || !fine) return <div className={className}>{children}</div>;
  return (
    <div style={{ perspective: 900 }} className="h-full">
      <motion.div
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); px.set((e.clientX - r.left) / r.width); py.set((e.clientY - r.top) / r.height); }}
        onPointerLeave={() => { px.set(0.5); py.set(0.5); }}
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
        className={`relative h-full ${className}`}
      >
        {children}
        {glare && <motion.span aria-hidden style={{ background: shine }} className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-200 [div:hover>&]:opacity-100" />}
      </motion.div>
    </div>
  );
}

/** Pulls its child a little toward the pointer, like a magnet. */
export function Magnetic({ children, strength = 0.28 }: { children: ReactNode; strength?: number }) {
  const reduce = useReducedMotion();
  const fine = useFinePointer();
  const x = useMotionValue(0), y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 16 }), sy = useSpring(y, { stiffness: 220, damping: 16 });
  if (reduce || !fine) return <>{children}</>;
  return (
    <motion.div
      className="inline-block"
      style={{ x: sx, y: sy }}
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - r.left - r.width / 2) * strength); y.set((e.clientY - r.top - r.height / 2) * strength); }}
      onPointerLeave={() => { x.set(0); y.set(0); }}
    >
      {children}
    </motion.div>
  );
}
