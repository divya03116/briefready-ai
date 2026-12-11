import { requireUser } from "@/lib/server/auth";
import { handle, json } from "@/lib/server/http";
import { getFor } from "@/lib/server/projects";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  return json({ project: await getFor(user, (await ctx.params).id) });
});
