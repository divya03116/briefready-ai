import { currentUser, toPublic } from "@/lib/server/auth";
import { handle, HttpError, json, rateLimit, clientIp, assertSameOrigin } from "@/lib/server/http";
import { acceptInvite, previewInvite } from "@/lib/server/projects";

export const runtime = "nodejs";

export const GET = handle(async (req: Request, ctx: { params: Promise<{ token: string }> }) => {
  rateLimit(`inv:${clientIp(req)}`, 60, 10 * 60_000);
  const info = await previewInvite((await ctx.params).token);
  if (!info) throw new HttpError(404, "This invitation is invalid or has expired.");
  const user = await currentUser();
  return json({ invite: { projectName: info.projectName, freelancerName: info.freelancerName }, user: user ? toPublic(user) : null });
});

export const POST = handle(async (req: Request, ctx: { params: Promise<{ token: string }> }) => {
  assertSameOrigin(req);
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Sign in as a client to accept this invitation.");
  const project = await acceptInvite(user, (await ctx.params).token);
  return json({ project });
});
