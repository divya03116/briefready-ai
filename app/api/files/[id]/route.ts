import { requireUser } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { readFile } from "@/lib/server/projects";

export const runtime = "nodejs";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const f = await readFile(user, (await ctx.params).id);
  return new Response(new Uint8Array(f.bytes), {
    headers: {
      "Content-Type": f.type,
      "Content-Disposition": `attachment; filename="${f.name.replace(/"/g, "")}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
});
