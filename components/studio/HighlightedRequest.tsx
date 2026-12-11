"use client";
import { useEffect, useMemo, useRef } from "react";
import type { Point } from "@/lib/core/types";

interface Props {
  text: string;
  points: Point[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

/** The client's own words, with every quoted phrase highlighted (F2). */
export function HighlightedRequest({ text, points, selectedId, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  const segments = useMemo(() => {
    const spans = points.filter((p) => p.span && p.label !== "missing");
    const cuts = new Set<number>([0, text.length]);
    spans.forEach((p) => {
      cuts.add(p.span![0]);
      cuts.add(p.span![1]);
    });
    const sorted = [...cuts].filter((n) => n >= 0 && n <= text.length).sort((a, b) => a - b);
    const out: { start: number; end: number; covering: Point[] }[] = [];
    for (let i = 0; i < sorted.length - 1; i++) {
      const [s, e] = [sorted[i], sorted[i + 1]];
      if (s === e) continue;
      const covering = spans
        .filter((p) => p.span![0] <= s && p.span![1] >= e)
        .sort((a, b) => a.span![1] - a.span![0] - (b.span![1] - b.span![0]));
      out.push({ start: s, end: e, covering });
    }
    return out;
  }, [text, points]);

  useEffect(() => {
    if (!selectedId) return;
    const el = containerRef.current?.querySelector(`[data-ids~="${selectedId}"]`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  return (
    <div ref={containerRef} className="whitespace-pre-wrap break-words text-[16px] leading-[1.9] text-fg">
      {segments.map((seg) => {
        const chunk = text.slice(seg.start, seg.end);
        if (!seg.covering.length) return <span key={seg.start}>{chunk}</span>;
        const ids = seg.covering.map((p) => p.id);
        const selected = selectedId != null && ids.includes(selectedId);
        const unclear = seg.covering.some((p) => p.label === "unclear");
        const cls = selected ? "hl-selected" : unclear ? "hl-unclear" : "hl-confirmed";
        const top = seg.covering[0];
        return (
          <mark
            key={seg.start}
            data-ids={ids.join(" ")}
            role="button"
            tabIndex={0}
            title={`${top.label[0].toUpperCase() + top.label.slice(1)}: ${top.title}${top.note ? ` (${top.note})` : ""}`}
            onClick={() => onSelect(top.id)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect(top.id))}
            className={`hl ${cls} text-inherit`}
            style={{ color: "inherit" }}
          >
            {chunk}
          </mark>
        );
      })}
    </div>
  );
}
