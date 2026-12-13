export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--color-accent)] shadow-[0_0_0_1.5px_#1c1b19]">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
          <path d="M6.5 8h11M6.5 11.5h7.5" stroke="#1c1b19" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="7.6" cy="16.2" r="1.4" fill="#2f7d63" />
          <circle cx="12" cy="16.2" r="1.4" fill="#b97a00" />
          <circle cx="16.4" cy="16.2" r="1.4" fill="#c2453d" />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="whitespace-nowrap font-display text-[15px] font-semibold tracking-tight text-fg">
            BriefReady<span className="text-gradient"> AI</span>
          </span>
          <span className="mt-1 font-mono text-[9px] tracking-[0.3em] text-muted">BY IDEONIX</span>
        </span>
      )}
    </span>
  );
}
