"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const ProcessingScene = dynamic(() => import("@/components/three/ProcessingScene"), { ssr: false });

/* The bakery request, phrase by phrase, with the verdict each phrase earns. */
const PARTS: { t: string; k?: "c" | "u"; note?: string }[] = [
  { t: "Hi, we need a " },
  { t: "modern", k: "u", note: "Which visual references?" },
  { t: " " },
  { t: "website for our bakery", k: "c", note: "Project type confirmed" },
  { t: " " },
  { t: "quickly", k: "u", note: "No launch date given" },
  { t: ". It should " },
  { t: "show our menu", k: "c", note: "Menu section" },
  { t: " and " },
  { t: "have a contact form", k: "c", note: "Contact form" },
  { t: ". " },
  { t: "We'll send photos", k: "c", note: "Client supplies photos" },
  { t: ". Budget " },
  { t: "around 15k", k: "u", note: "Currency and scope unclear" },
  { t: "." },
];

const CHAPTERS = [
  { title: "It reads every phrase.", body: "The message is split into small pieces. Nothing gets summarised away and nothing gets added." },
  { title: "It checks the quotes.", body: "If the AI points to a phrase, that phrase has to appear in the client's message, word for word." },
  { title: "Clear asks are Confirmed. Fuzzy words are Unclear.", body: "“Show our menu” is something you can build. “Quickly” and “around 15k” turn into questions for the client." },
  { title: "Whatever they skipped is Missing.", body: "Number of pages, hosting, rounds of revisions and support never came up. These are the things people argue about later." },
];

export function Story() {
  const root = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [auto, setAuto] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.dataset.stage = "3";
      progress.current = 1;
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
          end: "+=2600",
          pin: ".story-pin",
          scrub: 0.6,
          onUpdate: (self) => {
            progress.current = self.progress;
            el.dataset.stage = String(Math.min(3, Math.floor(self.progress * 4)));
            el.style.setProperty("--p", self.progress.toFixed(3));
          },
        });
      });
      mm.add("(max-width: 899px)", () => {
        el.dataset.stage = "3";
        setAuto(true);
      });
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section id="story" ref={root} data-stage="0" className="relative">
      <div className="story-pin flex min-h-[100svh] items-center py-20">
        <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <h2 className="font-display text-3xl font-semibold leading-tight sm:text-5xl">Watch a loose request turn into a checked brief</h2>
            <div className="mt-6 h-px w-full bg-line">
              <div className="h-px origin-left bg-gradient-to-r from-electric to-[var(--color-accent)]" style={{ transform: "scaleX(var(--p, 1))" }} />
            </div>
            <figure className="glass mt-6 rounded-2xl p-5">
              <figcaption className="flex justify-between text-xs text-muted">
                <span>Message from client</span>
                <span className="font-mono">09:42</span>
              </figcaption>
              <p className="mt-3 text-[15px] leading-[1.85] text-fg">
                {PARTS.map((p, i) =>
                  p.k ? (
                    <span key={i} className={`story-hl story-${p.k} rounded px-0.5`} title={p.note}>
                      {p.t}
                    </span>
                  ) : (
                    <span key={i}>{p.t}</span>
                  )
                )}
              </p>
            </figure>
            <ol className="mt-6 space-y-4">
              {CHAPTERS.map((c, i) => (
                <li key={c.title} className="story-step" data-step={i}>
                  <p className="text-[15px] leading-relaxed text-muted">
                    <strong className="font-semibold text-fg">{c.title}</strong> {c.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          <div className="relative h-[380px] sm:h-[460px] lg:h-[min(72vh,620px)]">
            <div className="absolute inset-0 rounded-[2rem] bg-[radial-gradient(closest-side,rgba(245,197,24,0.16),transparent)]" />
            <ProcessingScene progress={progress} auto={auto} />
          </div>
        </div>
      </div>
      <style>{`
        #story .story-hl { transition: background .5s, box-shadow .5s; }
        #story[data-stage="0"] .story-hl { background: rgba(28,27,25,.06); }
        #story[data-stage="2"] .story-c, #story[data-stage="3"] .story-c { background: rgba(47,125,99,.18); box-shadow: inset 0 -2px 0 #2f7d63; }
        #story[data-stage="2"] .story-u, #story[data-stage="3"] .story-u { background: rgba(245,197,24,.35); box-shadow: inset 0 -2px 0 #b97a00; }
        #story[data-stage="1"] .story-hl { background: rgba(245,197,24,.5); box-shadow: inset 0 -2px 0 #1c1b19; }
        @media (min-width: 900px) {
          #story .story-step { transition: opacity .4s; opacity: .35; }
          #story[data-stage="0"] .story-step[data-step="0"],
          #story[data-stage="1"] .story-step[data-step="1"],
          #story[data-stage="2"] .story-step[data-step="2"],
          #story[data-stage="3"] .story-step[data-step="3"] { opacity: 1; }
        }
      `}</style>
    </section>
  );
}
