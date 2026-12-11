import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetView } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Reset password | BriefReady", robots: { index: false } };

export default function Page() {
  return (
    <AuthShell>
      <Suspense>
        <ResetView />
      </Suspense>
    </AuthShell>
  );
}
