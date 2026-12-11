"use client";

const WORDS = ["“quickly”", "“modern”", "“around 15k”", "“ASAP”", "“something like Cult.fit”", "“maybe payments too”", "“jaldi”", "“premium feel”", "“budget is flexible”", "“simple but nice”"];

/** The kind of wording BriefReady flags, scrolling past. */
export function Marquee() {
  const row = [...WORDS, ...WORDS];
  return (
    <section aria-label="Examples of vague wording BriefReady detects" className="relative border-y border-line bg-ink-2/60 py-5">
      <div className="flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]">
        <div className="flex shrink-0 animate-[marquee_38s_linear_infinite] gap-10 pr-10 motion-reduce:animate-none">
          {row.map((w, i) => (
            <span key={i} className="flex items-center gap-10 whitespace-nowrap font-display text-xl text-muted/80 sm:text-2xl">
              {w}
              <span className="h-1.5 w-1.5 rounded-full bg-warn/70" />
            </span>
          ))}
        </div>
      </div>
      <style>{`@keyframes marquee { from { transform: translateX(0) } to { transform: translateX(-50%) } }`}</style>
    </section>
  );
}
