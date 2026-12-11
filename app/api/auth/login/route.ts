import { z } from "zod";
import { checkPassword, findUserByEmail, hashPassword, normEmail, portalHome, startSession, toPublic } from "@/lib/server/auth";
import { clientIp, handle, HttpError, json, rateLimit, readBody } from "@/lib/server/http";

export const runtime = "nodejs";

const Body = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(160),
  password: z.string().min(1, "Enter your password.").max(128),
  remember: z.boolean().optional(),
});

let dummy: ReturnType<typeof hashPassword> | undefined;

export const POST = handle(async (req: Request) => {
  const body = await readBody(req, Body);
  rateLimit(`login:${clientIp(req)}:${normEmail(body.email)}`, 8, 10 * 60_000);
  const user = await findUserByEmail(body.email);
  // Do the same amount of work whether or not the account exists.
  const ok = user?.pw ? await checkPassword(body.password, user.pw) : (await checkPassword(body.password, await (dummy ??= hashPassword("not-a-real-password"))), false);
  if (!user || !ok) throw new HttpError(401, "That email and password don't match. Check them and try again.");
  await startSession(user, body.remember ?? false);
  return json({ user: toPublic(user), redirect: portalHome(user.role) });
});
