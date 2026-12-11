import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginView } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Sign in | BriefReady", description: "Sign in to BriefReady, or explore it instantly with a client or freelancer demo account." };

export default function LoginPage() {
  return (
    <AuthShell>
      <Suspense>
        <LoginView />
      </Suspense>
    </AuthShell>
  );
}
