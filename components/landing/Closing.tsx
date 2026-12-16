"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowUpRight, LogIn, Plus } from "lucide-react";
import { Logo } from "@/components/ui/Logo";

const BriefScene = dynamic(() => import("@/components/three/BriefScene"), { ssr: false });

const FAQ = [
  { q: "Does BriefReady make up requirements?", a: "No. A point is only Confirmed if it quotes something the client actually wrote. After the AI answers, code checks each quote, and any that don't match get downgraded." },
  { q: "What happens if Gemini is unavailable?", a: "The rule-based scan still runs and gives you a full review. The studio shows which one was used." },
  { q: "Where is my data stored?", a: "Not on a server. Drafts stay in your browser's local storage, and you can delete them whenever you like." },
  { q: "Do I need an account?", a: "Only to save projects or work with a client, and signing up takes a minute. To look around first, use a demo account. It needs no sign-up." },
  { q: "Which project types are supported?", a: "Websites, mobile apps and general projects. Each one has its own checklist of things clients often forget to mention." },
];

export function Faq() {
  return (
    <section id="faq" className="relative py-28">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr]">
        <h2 className="font-display text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">Common questions</h2>
        <div className="divide-y divide-line border-y border-line">
          {FAQ.map((f) => (
            <details key={f.q} className="faq group py-5">
              <summary className="flex items-center justify-between gap-6 text-lg font-medium text-fg">
                {f.q}
                <Plus size={20} className="faq-icon shrink-0 text-electric transition-transform duration-300" />
              </summary>
              <p className="mt-3 max-w-2xl leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CallToAction() {
  return (
    <section className="relative px-4 pb-24 sm:px-6">
      <div className="glow-border relative mx-auto grid max-w-7xl overflow-hidden rounded-[2.5rem] border border-line bg-[radial-gradient(70%_120%_at_0%_0%,rgba(245,197,24,0.28),transparent_60%),radial-gradient(70%_120%_at_100%_100%,rgba(47,125,99,0.16),transparent_60%),#fffdf7] shadow-[0_30px_80px_-40px_rgba(60,45,10,0.35)] lg:grid-cols-[1fr_1.1fr]">
        <div className="bg-grid pointer-events-none absolute inset-0" />
        <div className="relative px-6 pb-4 pt-16 sm:px-12 lg:py-20">
          <h2 className="font-display text-4xl font-semibold leading-[1.02] sm:text-6xl">The brief your client meant to write.</h2>
          <p className="mt-5 max-w-md text-lg text-muted">
            You get the confirmed requirements, a deliverables checklist and the questions to ask before you price the job. It takes a few minutes, and the demo needs no sign-up.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/login" className="btn-primary text-base">
              <LogIn size={18} /> Sign in
            </Link>
            <Link href="/login#demo" className="btn-ghost !px-5 !py-3 text-base">
              Try a demo <ArrowUpRight size={18} />
            </Link>
          </div>
        </div>
        <div className="relative h-[380px] sm:h-[460px] lg:h-auto lg:min-h-[520px]">
          <BriefScene />
        </div>
      </div>
    </section>
  );
}

const TEAM = ["Kirtan Ladani", "Divya Akbari", "Kavya Kansagara", "Dhwani Padaliya"];

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            Turns a casual client message into a project brief that client and freelancer both approve.
          </p>
        </div>
        <nav aria-label="Product" className="text-sm">
          <p className="font-medium text-fg">Product</p>
          <ul className="mt-4 space-y-2 text-muted">
            <li><Link className="hover:text-fg" href="/login">Sign in</Link></li>
            <li><Link className="hover:text-fg" href="/login#demo">Try a demo</Link></li>
            <li><Link className="hover:text-fg" href="/register">Create an account</Link></li>
            <li><a className="hover:text-fg" href="#features">Features</a></li>
            <li><a className="hover:text-fg" href="#roadmap">New features</a></li>
            <li><a className="hover:text-fg" href="#all-features">All features</a></li>
          </ul>
        </nav>
        <nav aria-label="Learn" className="text-sm">
          <p className="font-medium text-fg">Learn</p>
          <ul className="mt-4 space-y-2 text-muted">
            <li><a className="hover:text-fg" href="#story">How it reads</a></li>
            <li><a className="hover:text-fg" href="#workflow">Workflow</a></li>
            <li><a className="hover:text-fg" href="#faq">FAQ</a></li>
          </ul>
        </nav>
        <div className="text-sm">
          <p className="font-medium text-fg"><a href="#team" className="hover:underline">Team IDEONIX</a></p>
          <ul className="mt-4 space-y-2 text-muted">
            {TEAM.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-7xl px-4 py-6 text-xs text-muted sm:px-6">© 2026 Team IDEONIX. The AI output is a draft, so check each point with your client.</p>
      </div>
    </footer>
  );
}
