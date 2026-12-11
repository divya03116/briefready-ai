import { requireUser } from "@/lib/server/auth";
import { handle, json, readBody } from "@/lib/server/http";
import { ActionSchema, applyAction } from "@/lib/server/projects";

export const runtime = "nodejs";

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const action = await readBody(req, ActionSchema, 600_000);
  const { project, extra } = await applyAction(user, (await ctx.params).id, action);
  return json({ project, ...extra });
});
