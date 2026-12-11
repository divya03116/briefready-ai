"use client";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/portal/api";
import type { PublicUser } from "@/lib/portal/types";

export function InviteView({ token }: { token: string }) {
  const [info, setInfo] = useState<{ invite: { projectName: string; freelancerName: string }; user: PublicUser | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<typeof info>(`/api/invites/${token}`).then(setInfo).catch((e) => setError((e as Error).message));
  }, [token]);

  const accept = async () => {
    setBusy(true);
    try {
      const res = await api<{ project: { id: string } }>(`/api/invites/${token}`, {});
      window.location.assign(`/client/projects/${res.project.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  if (error && !info) return <div><h2 className="font-display text-3xl font-semibold">Invitation unavailable</h2><p className="mt-2 text-muted">{error}</p><Link href="/login" className="btn-primary mt-6">Go to sign in</Link></div>;
  if (!info) return <p className="flex items-center gap-2 text-muted"><Loader2 className="animate-spin" size={18} /> Checking your invitation…</p>;

  const next = encodeURIComponent(`/invite/${token}`);
  return (
    <div>
      <h2 className="font-display text-3xl font-semibold tracking-tight">{info.invite.freelancerName} invited you to “{info.invite.projectName}”</h2>
      {error && <p role="alert" className="mt-4 rounded-xl border border-miss/40 bg-miss/10 px-3 py-2.5 text-sm text-[#9c2f28]">{error}</p>}
      {!info.user && (
        <div className="mt-6 space-y-3">
          <p className="text-muted">Sign in or create a client account to join this project.</p>
          <Link href={`/register?role=client&next=${next}`} className="btn-primary w-full justify-center">Create a client account</Link>
          <Link href={`/login?next=${next}`} className="btn-ghost w-full justify-center">I already have an account</Link>
        </div>
      )}
      {info.user?.role === "client" && (
        <div className="mt-6">
          <p className="text-muted">You&apos;re signed in as {info.user.name}.</p>
          <button onClick={accept} disabled={busy} className="btn-primary mt-4 w-full justify-center">{busy ? "Joining…" : "Join this project"}</button>
        </div>
      )}
      {info.user?.role === "freelancer" && <p className="mt-6 rounded-xl border border-line bg-white p-4 text-sm text-muted">You&apos;re signed in as a freelancer. Invitations can only be accepted with a client account. Sign out and sign in as the client.</p>}
    </div>
  );
}
