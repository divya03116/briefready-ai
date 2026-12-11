import { z } from "zod";
import { portalHome, startSession, toPublic } from "@/lib/server/auth";
import { createDemoSession } from "@/lib/server/demo";
import { clientIp, handle, json, rateLimit, readBody } from "@/lib/server/http";

export const runtime = "nodejs";

const Body = z.object({ role: z.enum(["client", "freelancer"]) });

/** Instant demo access: a fresh, isolated demo environment and a session for it. No credentials. */
export const POST = handle(async (req: Request) => {
  const { role } = await readBody(req, Body);
  rateLimit(`demo:${clientIp(req)}`, 30, 10 * 60_000);
  const user = await createDemoSession(role);
  await startSession(user, false);
  return json({ user: toPublic(user), redirect: portalHome(role) });
});
