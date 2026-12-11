import { endSession } from "@/lib/server/auth";
import { assertSameOrigin, handle, json } from "@/lib/server/http";

export const runtime = "nodejs";

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await endSession();
  return json({ ok: true });
});
