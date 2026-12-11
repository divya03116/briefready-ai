import { z } from "zod";
import { checkPassword, hashPassword, requireUser, toPublic } from "@/lib/server/auth";
import { handle, HttpError, json, readBody } from "@/lib/server/http";
import { getStore } from "@/lib/server/store";

export const runtime = "nodejs";

const Body = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  company: z.string().trim().max(80).optional(),
  headline: z.string().trim().max(100).optional(),
  currentPassword: z.string().max(128).optional(),
  newPassword: z.string().min(8, "Use at least 8 characters.").max(128).optional(),
});

/** Edit your own profile or password. A user document can only ever be the caller's own. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const body = await readBody(req, Body);
  if (body.name) user.name = body.name;
  if (body.company !== undefined) user.company = body.company || undefined;
  if (body.headline !== undefined) user.headline = body.headline || undefined;
  if (body.newPassword) {
    if (user.demo || !user.pw) throw new HttpError(400, "Demo accounts don't have a password.");
    if (!body.currentPassword || !(await checkPassword(body.currentPassword, user.pw))) throw new HttpError(400, "Your current password is not correct.");
    user.pw = await hashPassword(body.newPassword);
  }
  await getStore().put("users", user.id, user);
  return json({ user: toPublic(user) });
});
