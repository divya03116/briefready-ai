import type { ChangeKind } from "@/lib/core/scope";

export const KIND: Record<ChangeKind, { label: string; cls: string }> = {
  new: { label: "New work", cls: "bg-[#f5c518]/45 text-[#6b5200]" },
  changed: { label: "Changed", cls: "bg-[#f5c518]/45 text-[#6b5200]" },
  unclear: { label: "Too vague to price", cls: "bg-miss/12 text-[#9c2f28]" },
  resolved: { label: "Answers an open point", cls: "bg-ok/15 text-[#1f6a4e]" },
  covered: { label: "Already covered", cls: "bg-fg/8 text-muted" },
  info: { label: "Noted", cls: "bg-fg/8 text-muted" },
};

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export const shortDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
