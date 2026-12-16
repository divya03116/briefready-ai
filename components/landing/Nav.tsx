"use client";
import Link from "next/link";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { useState } from "react";
import { Logo } from "@/components/ui/Logo";

const LINKS = [
  { href: "#story", label: "How it reads" },
  { href: "#verdicts", label: "Verdicts" },
  { href: "#workflow", label: "Workflow" },
  { href: "#demo", label: "Try it" },
  { href: "#features", label: "Features" },
  { href: "#roadmap", label: "New & upcoming" },
  { href: "#faq", label: "FAQ" },
];

export function Nav() {
  const { scrollY } = useScroll();
  const bg = useTransform(scrollY, [0, 120], ["rgba(247,242,232,0)", "rgba(247,242,232,0.82)"]);
  const border = useTransform(scrollY, [0, 120], ["rgba(28,27,25,0)", "rgba(28,27,25,0.14)"]);
  const [open, setOpen] = useState(false);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6">
      <motion.nav
        style={{ backgroundColor: bg, borderColor: border }}
        className="mx-auto flex h-14 max-w-7xl items-center justify-between rounded-full border px-3 backdrop-blur-xl sm:px-5"
        aria-label="Main"
      >
        <Link href="/" aria-label="BriefReady AI home">
          <Logo />
        </Link>
        <div className="hidden items-center gap-1 text-sm text-muted lg:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="rounded-full px-3 py-1.5 transition hover:bg-fg/5 hover:text-fg">
              {l.label}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Link href="/login" className="hidden rounded-full px-3 py-1.5 text-sm text-muted transition hover:bg-fg/5 hover:text-fg sm:block">Sign in</Link>
          <Link href="/login#demo" className="btn-primary whitespace-nowrap !px-4 !py-2 text-sm">
            <span className="hidden sm:inline">Try a demo</span><span className="sm:hidden">Demo</span> <ArrowUpRight size={16} />
          </Link>
          <button className="btn-ghost !p-2 lg:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </motion.nav>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="glass mx-auto mt-2 max-w-7xl rounded-3xl p-3 lg:hidden"
          >
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3 text-fg hover:bg-fg/5">
                {l.label}
              </a>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
