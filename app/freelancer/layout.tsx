import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PortalProvider } from "@/components/portal/PortalProvider";
import { Shell } from "@/components/portal/Shell";
import { currentUser, portalHome, toPublic } from "@/lib/server/auth";
import { listFor } from "@/lib/server/projects";
import { getStore } from "@/lib/server/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Freelancer portal | BriefReady", robots: { index: false } };

export default async function FreelancerLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== "freelancer") redirect(portalHome(user.role));
  const initial = await listFor(user);
  return (
    <PortalProvider user={toPublic(user)} initial={initial} storage={getStore().persistent ? "durable" : "temporary"}>
      <Shell role="freelancer">{children}</Shell>
    </PortalProvider>
  );
}
