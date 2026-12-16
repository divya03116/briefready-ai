"use client";
import { motion } from "framer-motion";

const TEAM = ["Kirtan Ladani", "Divya Akbari", "Kavya Kansagara", "Dhwani Padaliya"];

export function Team() {
  return (
    <section id="team" className="relative py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <h2 className="max-w-2xl font-display text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">Built by Team IDEONIX</h2>
        <p className="mt-4 max-w-xl text-muted">Meet the four people behind BriefReady.</p>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TEAM.map((name, i) => (
            <motion.li
              key={name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ delay: i * 0.07, duration: 0.5 }}
              className="glass flex items-center gap-4 rounded-2xl p-5"
            >
              <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-fg/30 bg-[var(--color-accent)] font-display text-lg font-semibold">
                {name.split(" ").map((w) => w[0]).join("")}
              </span>
              <span className="font-display text-lg font-medium leading-tight">{name}</span>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}
