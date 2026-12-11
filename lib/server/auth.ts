import { cookies } from "next/headers";
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { PublicUser, Role } from "@/lib/portal/types";
import { getStore } from "./store";
import { COOKIE, signToken, verifyToken } from "./token";
import { HttpError } from "./http";
import { ensureDemo } from "./demo";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export interface UserDoc {
  id: string;
  email: string;
  name: string;
  role: Role;
  pw?: { salt: string; hash: string };
  demo?: boolean;
  ns?: string;
  company?: string;
  headline?: string;
  createdAt: number;
}

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(pw, salt, 64);
  return { salt: salt.toString("hex"), hash: hash.toString("hex") };
}

export async function checkPassword(pw: string, stored: { salt: string; hash: string }) {
  const hash = await scrypt(pw, Buffer.from(stored.salt, "hex"), 64);
  const expected = Buffer.from(stored.hash, "hex");
  return hash.length === expected.length && timingSafeEqual(hash, expected);
}

export const normEmail = (e: string) => e.trim().toLowerCase();
export const DEMO_DOMAIN = "demo.briefready.invalid";

export function toPublic(u: UserDoc): PublicUser {
  return { id: u.id, name: u.name, email: u.email, role: u.role, demo: !!u.demo, company: u.company, headline: u.headline };
}

export async function findUserByEmail(email: string): Promise<UserDoc | null> {
  const e = normEmail(email);
  const users = await getStore().list<UserDoc>("users");
  return users.find((u) => u.email === e && !u.demo) ?? null;
}

export async function startSession(user: UserDoc, remember: boolean) {
  const exp = Date.now() + (remember ? 30 * 864e5 : 24 * 36e5);
  const token = await signToken({ uid: user.id, role: user.role, k: user.demo ? "demo" : "real", ns: user.ns, exp });
  if (!token) throw new HttpError(503, "Sign-in is not configured on this server yet (AUTH_SECRET is missing).");
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(remember || user.demo ? { maxAge: Math.round((exp - Date.now()) / 1000) } : {}),
  });
}

export async function endSession() {
  (await cookies()).set(COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
}

/** The signed-in user, loaded from the store on every call so a deleted account loses access at once. */
export async function currentUser(): Promise<UserDoc | null> {
  const payload = await verifyToken((await cookies()).get(COOKIE)?.value);
  if (!payload) return null;
  const store = getStore();
  let user = await store.get<UserDoc>("users", payload.uid);
  if (!user && payload.k === "demo" && payload.ns) {
    // Demo data is rebuilt from the session's namespace if the server forgot it (e.g. a new serverless instance).
    await ensureDemo(payload.ns);
    user = await store.get<UserDoc>("users", payload.uid);
  }
  if (!user || user.role !== payload.role) return null;
  if (payload.k === "demo" ? !user.demo || user.ns !== payload.ns : !!user.demo) return null;
  return user;
}

export async function requireUser(role?: Role): Promise<UserDoc> {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Please sign in to continue.");
  if (role && user.role !== role) throw new HttpError(403, "Your account does not have access to this.");
  return user;
}

export const portalHome = (role: Role) => (role === "client" ? "/client/dashboard" : "/freelancer/dashboard");
