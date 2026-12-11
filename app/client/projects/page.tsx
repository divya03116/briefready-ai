"use client";
import Link from "next/link";
import { Plus } from "lucide-react";
import { usePortal } from "@/components/portal/PortalProvider";
import { ProjectList } from "@/components/portal/ProjectList";
import { Empty, PageHeader } from "@/components/portal/ui";

export default function ClientProjects() {
  const { projects } = usePortal();
  return (
    <div>
      <PageHeader title="My Projects" subtitle="Everything you've asked for, and where it stands." action={<Link href="/client/new" className="btn-primary"><Plus size={17} /> New project</Link>} />
      <ProjectList projects={projects} role="client" empty={<Empty title="No projects yet" body="Send your first request and a freelancer will turn it into a brief." action={<Link href="/client/new" className="btn-primary">Submit a request</Link>} />} />
    </div>
  );
}
