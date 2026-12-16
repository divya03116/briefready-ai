import { requireUser } from "@/lib/server/auth";
import { buildAgreementPdf } from "@/lib/server/agreement";
import { handle } from "@/lib/server/http";
import { getFor } from "@/lib/server/projects";
import { HttpError } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The quote and agreement as a PDF. The client only gets it once the freelancer has sent the quote. */
export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const project = await getFor(user, (await ctx.params).id);
  if (!project.quote) throw new HttpError(404, "There is no quote for this project yet.");
  const bytes = await buildAgreementPdf(project);
  const name = project.name.replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "project";
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="agreement-${name}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
});
