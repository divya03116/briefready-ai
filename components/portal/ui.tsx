"use client";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Tilt } from "@/components/fx/Tilt";
import { statusLabel, type ProjectStatus, type Role } from "@/lib/portal/types";

export function PageHeader({ title, subtitle, action, eyebrow }: { title: string; subtitle?: string; action?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">{eyebrow}</p>}
        <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[15px] text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ children, className = "", as: Tag = "div" }: { children: ReactNode; className?: string; as?: "div" | "section" | "article" }) {
  const reduce = useReducedMotion();
  const M = motion[Tag];
  // Scroll reveal: cards rise into place as they enter the viewport.
  return (
    <M
      initial={reduce ? false : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={`glass rounded-2xl p-4 sm:p-5 ${className}`}
    >
      {children}
    </M>
  );
}

/** Counts a number up from zero on first show. Non-numbers and reduced-motion users get the value as is. */
function CountUp({ value }: { value: ReactNode }) {
  const reduce = useReducedMotion();
  const target = typeof value === "number" ? value : null;
  // Start from the real value so the server and browser render the same thing; the count-up begins after mount.
  const [n, setN] = useState(target);
  useEffect(() => {
    if (target === null || reduce) { setN(target); return; }
    let raf = 0; const t0 = performance.now(); const dur = 700;
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / dur); setN(Math.round(target * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, reduce]);
  return <>{target === null ? value : n}</>;
}

export function Stat({ label, value, hint, tone = "plain", i = 0 }: { label: string; value: ReactNode; hint?: string; tone?: "plain" | "accent" | "ok" | "warn"; i?: number }) {
  const reduce = useReducedMotion();
  const bar = { plain: "bg-fg/20", accent: "bg-[var(--color-accent)]", ok: "bg-ok", warn: "bg-warn" }[tone];
  return (
    <Tilt max={5} className="rounded-2xl">
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.06, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      whileHover={reduce ? undefined : { y: -3 }}
      className="glass relative overflow-hidden rounded-2xl p-4 sm:p-5"
    >
      <span className={`absolute inset-x-0 top-0 h-1 ${bar}`} />
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className="mt-2 font-display text-4xl font-semibold tabular-nums"><CountUp value={value} /></p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </motion.div>
    </Tilt>
  );
}

const STATUS_STYLE: Record<ProjectStatus, string> = {
  requested: "bg-fg/8 text-fg border-fg/20",
  drafting: "bg-fg/8 text-fg border-fg/20",
  awaiting_client: "bg-[#f5c518]/30 text-[#6b5200] border-[#b97a00]/40",
  changes_requested: "bg-miss/10 text-[#9c2f28] border-miss/40",
  approved: "bg-ok/12 text-[#1f6a4e] border-ok/40",
  in_progress: "bg-ok/12 text-[#1f6a4e] border-ok/40",
  completed: "bg-ok/20 text-[#1f6a4e] border-ok/50",
};

export function StatusBadge({ status, role }: { status: ProjectStatus; role: Role }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]}`}>{statusLabel(status, role)}</span>;
}

export function Progress({ value, label = true }: { value: number; label?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <div className="flex items-center gap-2.5" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label="Progress">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-fg/10">
        <motion.div initial={reduce ? false : { width: 0 }} animate={{ width: `${value}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} className="h-full rounded-full bg-[var(--color-accent)] shadow-[inset_0_0_0_1px_rgb(28_27_25/0.7)]" />
      </div>
      {label && <span className="w-9 text-right font-mono text-xs tabular-nums text-muted">{value}%</span>}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`skeleton ${className}`} />;
}

export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="mt-3 h-4 w-96 max-w-full" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="mt-6 h-64" />
    </div>
  );
}

export function Empty({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-fg/25 px-6 py-12 text-center">
      <p className="font-display text-lg font-semibold">{title}</p>
      {body && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{body}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!open) return;
    const on = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", on);
    return () => document.removeEventListener("keydown", on);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[90] grid place-items-center overflow-y-auto p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-[#1c1b19]/50" onClick={onClose} aria-hidden />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={reduce ? false : { opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? undefined : { opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22 }}
            className={`glass relative w-full ${wide ? "max-w-2xl" : "max-w-md"} rounded-2xl p-5 sm:p-6`}
          >
            <div className="mb-3 flex items-start justify-between gap-4">
              <h2 className="font-display text-xl font-semibold">{title}</h2>
              <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-muted hover:bg-fg/5 hover:text-fg">
                <X size={18} />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Collapse({ title, count, defaultOpen = false, children }: { title: string; count?: number; defaultOpen?: boolean; children: ReactNode }) {
  return (
    <details open={defaultOpen} className="faq group rounded-2xl border border-line bg-white">
      <summary className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3.5 font-medium">
        <span>
          {title} {count !== undefined && <span className="ml-1 rounded-full bg-fg/8 px-2 py-0.5 font-mono text-xs text-muted">{count}</span>}
        </span>
        <span className="faq-icon text-xl leading-none text-muted transition-transform duration-300">+</span>
      </summary>
      <div className="border-t border-line px-4 py-4">{children}</div>
    </details>
  );
}
