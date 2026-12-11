import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotView } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Forgot password | BriefReady" };

export default function Page() {
  return (
    <AuthShell>
      <ForgotView />
    </AuthShell>
  );
}
