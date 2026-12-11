import { z } from "zod";
import { requireUser } from "@/lib/server/auth";
import { handle, json, readBody } from "@/lib/server/http";
import { addFile } from "@/lib/server/projects";

export const runtime = "nodejs";

const Body = z.object({ name: z.string().min(1).max(120), data: z.string().regex(/^[A-Za-z0-9+/=]+$/, "Invalid file data.") });

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { name, data } = await readBody(req, Body, 500_000);
  return json({ file: await addFile(user, (await ctx.params).id, name, data) }, 201);
});
