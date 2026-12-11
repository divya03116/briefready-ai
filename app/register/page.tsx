import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterView } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Create account | BriefReady" };

export default function RegisterPage() {
  return (
    <AuthShell heading="Start with a clear brief." sub="Sign up as a client to send requests and approve briefs, or as a freelancer to turn requests into briefs you can build from.">
      <Suspense>
        <RegisterView />
      </Suspense>
    </AuthShell>
  );
}
