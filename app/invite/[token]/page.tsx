import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { InviteView } from "@/components/auth/InviteView";

export const metadata: Metadata = { title: "Project invitation | BriefReady", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  return (
    <AuthShell heading="You've been invited to a project." sub="Your freelancer is preparing a brief. Join to review it, answer their questions and approve it.">
      <InviteView token={(await params).token} />
    </AuthShell>
  );
}
