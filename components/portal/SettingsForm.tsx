"use client";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/portal/api";
import { Card, Field, PageHeader } from "./ui";
import { usePortal } from "./PortalProvider";
import { useToast } from "@/components/studio/Toast";

export function SettingsForm() {
  const { user, storage } = usePortal();
  const notify = useToast();
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [extra, setExtra] = useState((user.role === "client" ? user.company : user.headline) ?? "");
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setBusy("profile");
    try {
      await api("/api/auth/profile", user.role === "client" ? { name, company: extra } : { name, headline: extra });
      notify("Profile saved");
      router.refresh();
    } catch (err) { notify((err as Error).message, "warn"); } finally { setBusy(null); }
  };
  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    setBusy("pw");
    try {
      await api("/api/auth/profile", { currentPassword: cur, newPassword: next });
      notify("Password changed");
      setCur(""); setNext("");
    } catch (err) { notify((err as Error).message, "warn"); } finally { setBusy(null); }
  };

  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" subtitle="Your profile and account." />
      <Card className="mb-5">
        <h2 className="font-display text-lg font-semibold">Profile</h2>
        <form onSubmit={saveProfile} className="mt-4 space-y-4">
          <Field label="Name"><input className="field" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} required /></Field>
          <Field label={user.role === "client" ? "Business or company" : "Headline"}><input className="field" value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={100} /></Field>
          <Field label="Email" hint={user.demo ? "Demo accounts use a placeholder address." : "Your sign-in email can't be changed here."}><input className="field opacity-70" value={user.demo ? "Demo account" : user.email} readOnly aria-readonly /></Field>
          <Field label="Account type"><input className="field opacity-70" value={user.role === "client" ? "Client" : "Freelancer"} readOnly aria-readonly /></Field>
          <button className="btn-primary" disabled={busy !== null}>{busy === "profile" && <Loader2 size={16} className="animate-spin" />} Save profile</button>
        </form>
      </Card>
      {!user.demo && (
        <Card className="mb-5">
          <h2 className="font-display text-lg font-semibold">Password</h2>
          <form onSubmit={savePassword} className="mt-4 space-y-4">
            <Field label="Current password"><input type="password" className="field" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" required /></Field>
            <Field label="New password" hint="At least 8 characters."><input type="password" className="field" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={8} required /></Field>
            <button className="btn-primary" disabled={busy !== null || next.length < 8}>{busy === "pw" && <Loader2 size={16} className="animate-spin" />} Change password</button>
          </form>
        </Card>
      )}
      <Card>
        <h2 className="font-display text-lg font-semibold">About this workspace</h2>
        <p className="mt-2 text-sm text-muted">
          {user.demo ? "This is a demo account. It has its own sample data, which is cleared automatically after a couple of days, and nothing here affects real accounts." : storage === "durable" ? "Your data is stored durably." : "This server currently keeps data in temporary storage. Ask the site owner to connect Redis so your work is kept."}
        </p>
      </Card>
    </div>
  );
}
