/**
 * Signed session tokens. Web Crypto only, so the same code runs in middleware (edge) and in route handlers (node).
 * Demo tokens and real tokens use different keys: a demo token can never grant access to a real account.
 */
import type { Role } from "@/lib/portal/types";

export const COOKIE = "br_session";

export interface SessionPayload {
  uid: string;
  role: Role;
  k: "real" | "demo";
  ns?: string;
  exp: number;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function b64u(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unb64u(s: string): Uint8Array {
  const pad = s.length % 4 ? "=".repeat(4 - (s.length % 4)) : "";
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Real sessions need AUTH_SECRET in production. Demo sessions use a public key and only ever reach demo data. */
export function secretFor(k: "real" | "demo"): string | null {
  if (k === "demo") return process.env.DEMO_SECRET || "briefready-public-demo-session-key";
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16) return process.env.AUTH_SECRET;
  return process.env.NODE_ENV === "production" ? null : "dev-only-secret-do-not-use-in-production";
}

async function hmac(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

function safeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a[i] ^ b[i];
  return r === 0;
}

export async function signToken(p: SessionPayload): Promise<string | null> {
  const secret = secretFor(p.k);
  if (!secret) return null;
  const body = b64u(enc.encode(JSON.stringify(p)));
  return `${p.k}.${body}.${b64u(await hmac(secret, `${p.k}.${body}`))}`;
}

export async function verifyToken(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token) return null;
  const [k, body, sig] = token.split(".");
  if ((k !== "real" && k !== "demo") || !body || !sig) return null;
  const secret = secretFor(k);
  if (!secret) return null;
  try {
    if (!safeEqual(await hmac(secret, `${k}.${body}`), unb64u(sig))) return null;
    const p = JSON.parse(dec.decode(unb64u(body))) as SessionPayload;
    if (p.k !== k || typeof p.uid !== "string" || (p.role !== "client" && p.role !== "freelancer")) return null;
    if (typeof p.exp !== "number" || p.exp < Date.now()) return null;
    if (k === "demo" && (!p.ns || !p.uid.startsWith("demo_"))) return null;
    return p;
  } catch {
    return null;
  }
}

export async function sha256hex(s: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)));
  return Array.from(d, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomToken(bytes = 24): string {
  return b64u(crypto.getRandomValues(new Uint8Array(bytes)));
}
