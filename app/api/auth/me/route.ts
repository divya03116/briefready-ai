import { currentUser, toPublic } from "@/lib/server/auth";
import { handle, json } from "@/lib/server/http";
import { getStore } from "@/lib/server/store";

export const runtime = "nodejs";

export const GET = handle(async () => {
  const user = await currentUser();
  return json({ user: user ? toPublic(user) : null, storage: getStore().persistent ? "durable" : "temporary" });
});
