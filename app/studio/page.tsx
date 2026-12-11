import type { Metadata } from "next";
import { Suspense } from "react";
import { Studio } from "@/components/studio/Studio";

export const metadata: Metadata = {
  title: "Studio | BriefReady AI by IDEONIX",
  description: "Paste a client request, review Confirmed, Unclear and Missing points, then edit and copy your brief.",
};

export default function StudioPage() {
  return (
    <Suspense fallback={<div className="bg-aurora min-h-dvh" />}>
      <Studio />
    </Suspense>
  );
}
