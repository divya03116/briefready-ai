import { requireUser } from "@/lib/server/auth";
import { handle, json, readBody } from "@/lib/server/http";
import { CreateSchema, createProject, listFor } from "@/lib/server/projects";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handle(async () => json(await listFor(await requireUser())));

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const input = await readBody(req, CreateSchema);
  if (user.role === "client" && input.review) input.review = undefined; // only freelancers run analyses
  return json({ project: await createProject(user, input) }, 201);
});
