"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { AlertCircle, ArrowRight, Briefcase, Eye, EyeOff, Loader2, UserRound } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/lib/portal/api";
import type { Role } from "@/lib/portal/types";

function safeNext(next: string | null, role: Role): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  if (next.startsWith(`/${role}`) || next.startsWith("/invite/")) return next;
  return null;
}

function ErrorLine({ msg }: { msg: string | null }) {
  if (!msg) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-xl border border-miss/40 bg-miss/10 px-3 py-2.5 text-sm text-[#9c2f28]">
      <AlertCircle size={16} className="mt-0.5 shrink-0" /> {msg}
    </p>
  );
}

function PasswordInput({ id, value, onChange, autoComplete, placeholder }: { id: string; value: string; onChange: (v: string) => void; autoComplete: string; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id={id} name={id} type={show ? "text" : "password"} className="field !pr-11" value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} placeholder={placeholder} required />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted hover:bg-fg/5 hover:text-fg">
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

function Label({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">{children}</label>;
}

export function LoginView() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState<"form" | Role | null>(null);
  const [error, setError] = useState<string | null>(null);
  const next = params.get("next");

  const go = (to: string) => window.location.assign(to);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy("form");
    try {
      const res = await api<{ redirect: string; user: { role: Role } }>("/api/auth/login", { email, password, remember });
      go(safeNext(next, res.user.role) ?? res.redirect);
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  };

  const demo = async (role: Role) => {
    setError(null);
    setBusy(role);
    try {
      const res = await api<{ redirect: string }>("/api/auth/demo", { role });
      go(safeNext(next, role) ?? res.redirect);
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  };
  void router;

  return (
    <div>
      <h2 className="font-display text-4xl font-semibold tracking-tight">Welcome back</h2>
      <p className="mt-1.5 text-muted">Sign in to your client portal or freelancer workspace.</p>

      <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
        <ErrorLine msg={error} />
        <div>
          <Label htmlFor="email">Email</Label>
          <input id="email" name="email" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="text-sm font-medium">Password</label>
            <Link href="/forgot-password" className="text-sm font-medium underline underline-offset-2">Forgot password?</Link>
          </div>
          <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" />
        </div>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 accent-[#1c1b19]" /> Remember me for 30 days
        </label>
        <button type="submit" disabled={busy !== null || !email || !password} className="btn-primary w-full justify-center text-base">
          {busy === "form" ? <><Loader2 size={18} className="animate-spin" /> Signing in…</> : <>Sign in <ArrowRight size={18} /></>}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-muted">
        New to BriefReady? <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="font-semibold text-fg underline underline-offset-2">Create an account</Link>
      </p>

      <section aria-labelledby="demo-h" className="mt-8 rounded-2xl border border-dashed border-fg/35 bg-white/60 p-4 sm:p-5">
        <h3 id="demo-h" className="font-display text-lg font-semibold">Explore BriefReady with a demo account</h3>
        <p className="mt-1 text-sm text-muted">No sign-up. You get your own private sample workspace, and nothing you do touches real accounts.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {([
            { role: "client" as const, label: "Continue as Client", icon: UserRound, note: "Review briefs, answer questions, approve" },
            { role: "freelancer" as const, label: "Continue as Freelancer", icon: Briefcase, note: "Analyse requests with AI, build briefs" },
          ]).map((d) => (
            <motion.button
              key={d.role}
              type="button"
              onClick={() => demo(d.role)}
              disabled={busy !== null}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              className={`group rounded-xl border-[1.5px] border-[#1c1b19] p-3.5 text-left transition-colors disabled:opacity-60 ${d.role === "client" ? "bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)]" : "bg-[#1c1b19] text-white hover:bg-[#2b2a27]"}`}
            >
              <span className="flex items-center gap-2 font-semibold">
                {busy === d.role ? <Loader2 size={18} className="animate-spin" /> : <d.icon size={18} />} {d.label}
              </span>
              <span className={`mt-1 block text-xs ${d.role === "client" ? "text-[#1c1b19]/70" : "text-white/65"}`}>{d.note}</span>
            </motion.button>
          ))}
        </div>
      </section>
    </div>
  );
}

export function RegisterView() {
  const params = useSearchParams();
  const initialRole = params.get("role") === "freelancer" ? "freelancer" : params.get("role") === "client" ? "client" : null;
  const [role, setRole] = useState<Role | null>(initialRole);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!role) return setError("Choose whether you are a client or a freelancer.");
    setError(null);
    setBusy(true);
    try {
      const res = await api<{ redirect: string; user: { role: Role } }>("/api/auth/register", { name, email, password, role, company: company || undefined, remember: true });
      window.location.assign(safeNext(params.get("next"), res.user.role) ?? res.redirect);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div>
      <h2 className="font-display text-4xl font-semibold tracking-tight">Create your account</h2>
      <p className="mt-1.5 text-muted">Tell us how you will use BriefReady. You can&apos;t change this later.</p>
      <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
        <ErrorLine msg={error} />
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">I am a…</legend>
          <div className="grid grid-cols-2 gap-3" role="radiogroup">
            {([{ r: "client" as const, t: "Client", d: "I need a project built", i: UserRound }, { r: "freelancer" as const, t: "Freelancer", d: "I build projects for clients", i: Briefcase }]).map((o) => (
              <button type="button" key={o.r} role="radio" aria-checked={role === o.r} onClick={() => setRole(o.r)} className={`rounded-xl border-[1.5px] p-3.5 text-left transition ${role === o.r ? "border-[#1c1b19] bg-[var(--color-accent)] shadow-[0_3px_0_#1c1b19]" : "border-fg/25 bg-white hover:border-fg/60"}`}>
                <span className="flex items-center gap-2 font-semibold"><o.i size={17} /> {o.t}</span>
                <span className="mt-0.5 block text-xs text-muted">{o.d}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <div><Label htmlFor="name">Full name</Label><input id="name" className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required /></div>
        <div><Label htmlFor="email">Email</Label><input id="email" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></div>
        {role === "client" && <div><Label htmlFor="company">Business or company <span className="font-normal text-muted">(optional)</span></Label><input id="company" className="field" value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" /></div>}
        <div><Label htmlFor="password">Password</Label><PasswordInput id="password" value={password} onChange={setPassword} autoComplete="new-password" placeholder="At least 8 characters" /></div>
        <button type="submit" disabled={busy || !name || !email || password.length < 8} className="btn-primary w-full justify-center text-base">
          {busy ? <><Loader2 size={18} className="animate-spin" /> Creating account…</> : <>Create account <ArrowRight size={18} /></>}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-muted">Already have an account? <Link href="/login" className="font-semibold text-fg underline underline-offset-2">Sign in</Link></p>
    </div>
  );
}

export function ForgotView() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "noemail">("idle");
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setState("busy");
    try {
      const res = await api<{ emailReady: boolean }>("/api/auth/password", { action: "forgot", email });
      setState(res.emailReady ? "sent" : "noemail");
    } catch (err) {
      setError((err as Error).message);
      setState("idle");
    }
  };
  return (
    <div>
      <h2 className="font-display text-4xl font-semibold tracking-tight">Reset your password</h2>
      <p className="mt-1.5 text-muted">Enter your email and we&apos;ll send a link to choose a new password.</p>
      {state === "sent" && <p role="status" className="mt-6 rounded-xl border border-ok/40 bg-ok/10 px-4 py-3 text-sm text-[#1f6a4e]">If an account exists for that address, a reset link is on its way. It works for one hour.</p>}
      {state === "noemail" && <p role="status" className="mt-6 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-[#6b4a00]">Password reset email is not set up on this server yet, so no email was sent. Ask the site administrator to reset your password.</p>}
      {(state === "idle" || state === "busy") && (
        <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
          <ErrorLine msg={error} />
          <div><Label htmlFor="email">Email</Label><input id="email" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></div>
          <button type="submit" disabled={state === "busy" || !email} className="btn-primary w-full justify-center text-base">{state === "busy" ? <><Loader2 size={18} className="animate-spin" /> Sending…</> : "Send reset link"}</button>
        </form>
      )}
      <p className="mt-5 text-center text-sm"><Link href="/login" className="font-semibold underline underline-offset-2">Back to sign in</Link></p>
    </div>
  );
}

export function ResetView() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api("/api/auth/password", { action: "reset", token, password });
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <h2 className="font-display text-4xl font-semibold tracking-tight">Choose a new password</h2>
      {done ? (
        <>
          <p role="status" className="mt-6 rounded-xl border border-ok/40 bg-ok/10 px-4 py-3 text-sm text-[#1f6a4e]">Your password has been changed.</p>
          <Link href="/login" className="btn-primary mt-5 w-full justify-center text-base">Go to sign in</Link>
        </>
      ) : (
        <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
          <ErrorLine msg={error || (token ? null : "This reset link is missing its token. Request a new one.")} />
          <div><Label htmlFor="password">New password</Label><PasswordInput id="password" value={password} onChange={setPassword} autoComplete="new-password" placeholder="At least 8 characters" /></div>
          <button type="submit" disabled={busy || !token || password.length < 8} className="btn-primary w-full justify-center text-base">{busy ? "Saving…" : "Change password"}</button>
        </form>
      )}
    </div>
  );
}
