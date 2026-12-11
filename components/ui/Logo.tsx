export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-electric to-violet shadow-[0_0_24px_-4px_rgba(77,124,255,0.8)]">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
          <path d="M6.5 8h11M6.5 11.5h7.5" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="7.6" cy="16.2" r="1.4" fill="#34d399" />
          <circle cx="12" cy="16.2" r="1.4" fill="#fbbf24" />
          <circle cx="16.4" cy="16.2" r="1.4" fill="#fb7185" />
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
