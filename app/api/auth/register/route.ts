import { z } from "zod";
import { DEMO_DOMAIN, findUserByEmail, hashPassword, normEmail, startSession, toPublic, portalHome, type UserDoc } from "@/lib/server/auth";
import { clientIp, handle, HttpError, json, rateLimit, readBody } from "@/lib/server/http";
import { getStore } from "@/lib/server/store";
import { uid } from "@/lib/core/types";

export const runtime = "nodejs";

const Body = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  email: z.string().trim().email("Enter a valid email address.").max(160),
  password: z.string().min(8, "Use at least 8 characters.").max(128),
  role: z.enum(["client", "freelancer"], { message: "Choose Client or Freelancer." }),
  company: z.string().trim().max(80).optional(),
  remember: z.boolean().optional(),
});

export const POST = handle(async (req: Request) => {
  const body = await readBody(req, Body);
  rateLimit(`reg:${clientIp(req)}`, 10, 10 * 60_000);
  const store = getStore();
  if (process.env.NODE_ENV === "production" && !store.persistent)
    throw new HttpError(503, "Account storage is not set up on this server yet, so new accounts cannot be saved. Try the demo accounts instead.");
  const email = normEmail(body.email);
  if (email.endsWith(DEMO_DOMAIN)) throw new HttpError(400, "That email address is reserved.");
  if (await findUserByEmail(email)) throw new HttpError(409, "An account with this email already exists. Try signing in.");
  const user: UserDoc = {
    id: uid("u"),
    email,
    name: body.name,
    role: body.role,
    company: body.company || undefined,
    pw: await hashPassword(body.password),
    createdAt: Date.now(),
  };
  await store.put("users", user.id, user);
  await startSession(user, body.remember ?? true);
  return json({ user: toPublic(user), redirect: portalHome(user.role) }, 201);
});
