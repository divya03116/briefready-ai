"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Play } from "lucide-react";
import { useState } from "react";
import { SPLINE_SCENE } from "@/components/three/SplineScene";

const loading = () => (
  <div className="absolute inset-0 grid place-items-center">
    <div className="h-72 w-72 animate-pulse rounded-full bg-[radial-gradient(circle,rgba(77,124,255,0.35),transparent_65%)]" />
  </div>
);
const NeuralBrain = dynamic(() => import("@/components/three/NeuralBrain"), { ssr: false, loading });
const SplineScene = dynamic(() => import("@/components/three/SplineScene"), { ssr: false, loading });

const LINES = ["From vague request", "to verified brief."];

export function Hero() {
  // Wait for the intro on the first visit; otherwise reveal straight away.
  const [delay] = useState(() => (typeof window !== "undefined" && !sessionStorage.getItem("ideonix.intro") ? 1.9 : 0.15));
  const ease = [0.22, 1, 0.36, 1] as const;

  return (
    <section className="noise relative isolate min-h-[100svh] overflow-hidden pt-24">
      <div className="bg-grid pointer-events-none absolute inset-0 -z-10" />
      <div className="absolute inset-0 -z-0">{SPLINE_SCENE ? <SplineScene /> : <NeuralBrain />}</div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink to-transparent" />

      <div className="pointer-events-none relative mx-auto flex min-h-[calc(100svh-6rem)] max-w-7xl flex-col justify-between px-4 pb-10 sm:px-6">
        <div className="pt-[8vh]">
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay, duration: 0.6 }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-line bg-ink/50 px-3 py-1 font-mono text-[11px] text-muted backdrop-blur"
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ok" /> Client briefs, checked and agreed before work starts
          </motion.p>
          <h1 className="font-display max-w-[14ch] text-[clamp(2.6rem,6.6vw,6.2rem)] font-semibold leading-[0.95] tracking-[-0.05em] text-fg">
            {LINES.map((l, i) => (
              <span key={l} className="block overflow-hidden pb-[0.06em]">
                <motion.span
                  className={`block ${i === 1 ? "text-gradient" : ""}`}
                  initial={{ y: "105%" }}
                  animate={{ y: 0 }}
                  transition={{ delay: delay + 0.1 + i * 0.12, duration: 0.9, ease }}
                >
                  {l}
                </motion.span>
              </span>
            ))}
          </h1>
        </div>

        <div className="mt-10 flex max-w-xl flex-col gap-6">
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: delay + 0.5, duration: 0.7 }}
            className="max-w-md text-base leading-relaxed text-muted sm:text-lg"
          >
            Paste the message your client sent. BriefReady sorts it into what they actually asked for, what&apos;s vague, and
            what they never mentioned, with their own words next to each point. You get a brief you can edit and a short list
            of questions to send back.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: delay + 0.65, duration: 0.7 }}
            className="pointer-events-auto flex flex-wrap gap-3"
          >
            <Link href="/studio" className="btn-primary text-base">
              Start a brief <ArrowUpRight size={18} />
            </Link>
            <Link href="/studio?sample=bakery" className="btn-ghost !px-5 !py-3 text-base">
              <Play size={16} /> Run the bakery example
            </Link>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
