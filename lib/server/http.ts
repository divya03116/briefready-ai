import { NextResponse } from "next/server";
import type { ZodType } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

/** Wrap a route handler: HttpError becomes a clean JSON response, anything else a generic 500. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status);
      console.error("[api]", err);
      return json({ error: "Something went wrong on the server. Please try again." }, 500);
    }
  };
}

/** Mutations must be JSON and, when the browser sends an Origin, come from this site. */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (origin) {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    let ok = false;
    try {
      ok = !!host && new URL(origin).host === host;
    } catch {
      ok = false;
    }
    if (!ok) throw new HttpError(403, "Cross-site requests are not allowed.");
  }
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) throw new HttpError(415, "Send JSON.");
}

export async function readBody<T>(req: Request, schema: ZodType<T>, maxBytes = 400_000): Promise<T> {
  assertSameOrigin(req);
  const raw = await req.text();
  if (raw.length > maxBytes) throw new HttpError(413, "That request is too large.");
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "The request body must be valid JSON.");
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(400, issue ? `${issue.path.join(".") || "Request"}: ${issue.message}` : "Invalid input.");
  }
  return parsed.data;
}

const buckets = new Map<string, number[]>();
/** Best-effort, per instance. */
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const recent = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 5000) buckets.clear();
  if (recent.length > max) throw new HttpError(429, "Too many attempts. Please wait a few minutes and try again.");
}

export function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
}
