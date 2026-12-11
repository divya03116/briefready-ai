import { z } from "zod";
import { findUserByEmail, hashPassword, type UserDoc } from "@/lib/server/auth";
import { clientIp, handle, HttpError, json, rateLimit, readBody } from "@/lib/server/http";
import { sendMail } from "@/lib/server/mail";
import { getStore } from "@/lib/server/store";
import { randomToken, sha256hex } from "@/lib/server/token";

export const runtime = "nodejs";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("forgot"), email: z.string().trim().email("Enter a valid email address.").max(160) }),
  z.object({ action: z.literal("reset"), token: z.string().min(10).max(100), password: z.string().min(8, "Use at least 8 characters.").max(128) }),
]);

function trustedOrigin(req: Request): string | null {
  const configured = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  if (configured) return configured.replace(/\/+$/, "");
  if (process.env.NODE_ENV !== "production") return req.headers.get("origin") ?? new URL(req.url).origin;
  return null;
}

export const POST = handle(async (req: Request) => {
  const body = await readBody(req, Body);
  const store = getStore();
  rateLimit(`pw:${clientIp(req)}`, 10, 10 * 60_000);

  if (body.action === "forgot") {
    const user = await findUserByEmail(body.email);
    const origin = trustedOrigin(req);
    const emailReady = !!(origin && process.env.RESEND_API_KEY && process.env.MAIL_FROM);
    if (user && origin) {
      const token = randomToken();
      await store.put("resets", await sha256hex(token), { userId: user.id, expires: Date.now() + 60 * 60_000 });
      // The link never comes from request headers in production: a forged Host or Origin would put the token on another site.
      const link = `${origin}/reset-password?token=${token}`;
      const sent = await sendMail(user.email, "Reset your BriefReady password", `Use this link within an hour to choose a new password:\n\n${link}\n\nIf you didn't ask for this, you can ignore this email.`);
      if (!sent && process.env.NODE_ENV !== "production") console.log(`[auth] password reset link for ${user.email}: ${link}`);
    }
    // The answer is the same whether or not the account exists.
    return json({ ok: true, emailReady });
  }

  const key = await sha256hex(body.token);
  const rec = await store.get<{ userId: string; expires: number }>("resets", key);
  if (!rec || rec.expires < Date.now()) throw new HttpError(400, "This reset link is invalid or has expired. Request a new one.");
  const user = await store.get<UserDoc>("users", rec.userId);
  if (!user || user.demo) throw new HttpError(400, "This reset link is invalid or has expired. Request a new one.");
  user.pw = await hashPassword(body.password);
  await store.put("users", user.id, user);
  await store.del("resets", key);
  return json({ ok: true });
});
