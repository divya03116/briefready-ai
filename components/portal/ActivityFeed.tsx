import { ago } from "@/lib/portal/api";
import type { ActivityDoc } from "@/lib/portal/types";

export function ActivityFeed({ items, empty = "Nothing has happened yet." }: { items: (ActivityDoc & { project?: string })[]; empty?: string }) {
  if (!items.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ol className="relative space-y-4 border-l border-fg/15 pl-5">
      {items.map((a, i) => (
        <li key={a.id} className="br-slide relative" style={{ animationDelay: `${Math.min(i, 10) * 0.05}s` }}>
          <span className={`absolute -left-[27px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ${a.role === "client" ? "bg-[var(--color-accent)] outline outline-1 outline-fg" : a.role === "freelancer" ? "bg-fg" : "bg-muted"}`} />
          <p className="text-sm"><span className="font-semibold">{a.actorName}</span> {a.text.charAt(0).toLowerCase() + a.text.slice(1)}</p>
          <p className="text-xs text-muted">{a.project ? `${a.project} · ` : ""}{ago(a.at)}</p>
        </li>
      ))}
    </ol>
  );
}
