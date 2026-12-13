import { beforeEach, describe, expect, it } from "vitest";
import { buildReview } from "@/lib/core/pipeline";
import { createDemoSession, demoIds, ensureDemo } from "@/lib/server/demo";
import { HttpError } from "@/lib/server/http";
import { acceptInvite, applyAction, cleanDoc, createProject, getFor, listFor, previewInvite } from "@/lib/server/projects";
import { MemoryStore, PostgresStore, RedisRestStore, setStore } from "@/lib/server/store";
import { signToken, verifyToken } from "@/lib/server/token";
import type { UserDoc } from "@/lib/server/auth";
import { SAMPLES } from "@/lib/samples";

const user = (id: string, role: "client" | "freelancer", extra: Partial<UserDoc> = {}): UserDoc => ({ id, email: `${id}@example.com`, name: id, role, createdAt: Date.now(), ...extra });
const fl = user("fl1", "freelancer", { name: "Fiona" });
const fl2 = user("fl2", "freelancer", { name: "Felix" });
const c1 = user("c1", "client", { name: "Cara" });
const c2 = user("c2", "client", { name: "Colm" });

const bakery = SAMPLES[0];
const review = buildReview(bakery.text, bakery.type);

async function rejects(p: Promise<unknown>, status: number) {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(HttpError);
    expect((e as HttpError).status).toBe(status);
    return;
  }
  throw new Error(`expected HttpError ${status}`);
}

beforeEach(() => setStore(new MemoryStore()));

/** Freelancer drafts a project and a client joins through an invitation. */
async function linkedProject() {
  const p = await createProject(fl, { name: "Bakery site", type: "website", description: bakery.text, review });
  const { extra } = await applyAction(fl, p.id, { action: "create_invite", email: "" });
  const token = String(extra!.invitePath).replace("/invite/", "");
  await acceptInvite(c1, token);
  return { id: p.id, token };
}

describe("sessions", () => {
  const exp = Date.now() + 60_000;
  it("signs and verifies, and rejects tampering and expiry", async () => {
    const t = (await signToken({ uid: "u1", role: "client", k: "real", exp }))!;
    expect((await verifyToken(t))?.uid).toBe("u1");
    const [k, body, sig] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ uid: "u1", role: "freelancer", k: "real", exp })).toString("base64url");
    expect(await verifyToken(`${k}.${forged}.${sig}`)).toBeNull();
    expect(await verifyToken(`${k}.${body}.${sig.slice(0, -2)}xx`)).toBeNull();
    expect(await verifyToken(undefined)).toBeNull();
    const old = (await signToken({ uid: "u1", role: "client", k: "real", exp: Date.now() - 1 }))!;
    expect(await verifyToken(old)).toBeNull();
  });
  it("a demo token cannot be turned into a real session", async () => {
    const d = (await signToken({ uid: "demo_c_x", role: "client", k: "demo", ns: "x", exp }))!;
    const [, body, sig] = d.split(".");
    expect(await verifyToken(`real.${body}.${sig}`)).toBeNull();
    // A demo-signed token that claims a real user id is rejected outright.
    const sneaky = (await signToken({ uid: "u-real", role: "client", k: "demo", ns: "x", exp }))!;
    expect(await verifyToken(sneaky)).toBeNull();
  });
});

describe("client and freelancer workflow", () => {
  it("runs the full loop: invite, questions, answers, brief, changes, approval", async () => {
    const { id } = await linkedProject();

    // The client can see the project but not the freelancer's private analysis or draft.
    let view = await getFor(c1, id);
    expect(view.review).toBeUndefined();
    expect(view.draft).toBeUndefined();

    await applyAction(fl, id, { action: "question", op: "add_many", items: [{ text: "When do you need it?", requirement: "Deadline" }, { text: "Who writes the menu text?" }] });
    // Drafts stay hidden until sent.
    expect((await getFor(c1, id)).questions).toHaveLength(0);
    await applyAction(fl, id, { action: "question", op: "send_all" });
    view = await getFor(c1, id);
    expect(view.questions.map((q) => q.status)).toEqual(["sent", "sent"]);

    const qid = view.questions[0].id;
    await applyAction(c1, id, { action: "answer", id: qid, answer: "1 March" });
    await applyAction(c1, id, { action: "answer", id: qid, answer: "1 March, firm" }); // editing is allowed
    let fv = await getFor(fl, id);
    expect(fv.questions.find((q) => q.id === qid)).toMatchObject({ status: "answered", answer: "1 March, firm" });
    await applyAction(fl, id, { action: "question", op: "resolve", id: qid });
    await rejects(applyAction(c1, id, { action: "answer", id: qid, answer: "changed my mind" }), 400);

    // Send brief v1, client asks for changes.
    await applyAction(fl, id, { action: "submit_brief", note: "First version" });
    await applyAction(c1, id, { action: "comment", target: "Contact form", text: "Add a phone field" });
    await applyAction(c1, id, { action: "request_changes", version: 1, note: "Launch is 1 March" });
    expect((await getFor(fl, id)).status).toBe("changes_requested");

    // Freelancer revises and resubmits; v1 cannot be approved any more.
    await applyAction(fl, id, { action: "submit_brief" });
    await rejects(applyAction(c1, id, { action: "approve", version: 1 }), 409);
    await applyAction(c1, id, { action: "approve", version: 2 });
    fv = await getFor(fl, id);
    expect(fv.status).toBe("approved");
    expect(fv.approvedVersion).toBe(2);
    expect(fv.versions[1]).toMatchObject({ status: "approved", decidedBy: "Cara" });
    expect(fv.versions[1].decidedAt).toBeGreaterThan(0);
  });

  it("an approved brief does not change when the draft is edited", async () => {
    const { id } = await linkedProject();
    await applyAction(fl, id, { action: "submit_brief" });
    await applyAction(c1, id, { action: "approve", version: 1 });
    const before = JSON.stringify((await getFor(c1, id)).versions[0]);

    const doc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Totally different brief" }] }] };
    await applyAction(fl, id, { action: "save_draft", title: "Edited", doc });
    expect(JSON.stringify((await getFor(c1, id)).versions[0])).toBe(before);

    // Sending the edit creates v2 that needs its own approval; v1 stays approved.
    await applyAction(fl, id, { action: "submit_brief" });
    const v = await getFor(c1, id);
    expect(v.versions.map((x) => x.status)).toEqual(["approved", "submitted"]);
    expect(v.approvedVersion).toBe(1);
    expect(v.status).toBe("awaiting_client");
  });

  it("deliverables can be added, edited, completed, reopened and deleted, and drive progress", async () => {
    const { id } = await linkedProject();
    await applyAction(fl, id, { action: "deliverable", op: "add", text: "Home page" });
    let p = await getFor(fl, id);
    const d = p.deliverables[0];
    await applyAction(fl, id, { action: "deliverable", op: "update", id: d.id, text: "Home page with menu" });
    await applyAction(fl, id, { action: "deliverable", op: "toggle", id: d.id });
    p = await getFor(fl, id);
    expect(p.deliverables[0]).toMatchObject({ text: "Home page with menu", done: true });
    await applyAction(fl, id, { action: "deliverable", op: "toggle", id: d.id });
    expect((await getFor(fl, id)).deliverables[0].done).toBe(false);
    await applyAction(fl, id, { action: "deliverable", op: "delete", id: d.id });
    expect((await getFor(fl, id)).deliverables).toHaveLength(0);
  });

  it("work cannot start before a brief is approved", async () => {
    const { id } = await linkedProject();
    await rejects(applyAction(fl, id, { action: "update_meta", status: "in_progress" }), 400);
    await applyAction(fl, id, { action: "submit_brief" });
    await applyAction(c1, id, { action: "approve", version: 1 });
    await applyAction(fl, id, { action: "update_meta", status: "in_progress" });
    expect((await getFor(fl, id)).status).toBe("in_progress");
  });

  it("client requests land in the inbox and a freelancer can take one", async () => {
    const created = await createProject(c1, { name: "Gym app", type: "mobile_app", description: "We need a gym app for members." });
    expect((await listFor(fl)).inbox.map((i) => i.id)).toContain(created.id);
    const inboxItem = (await listFor(fl)).inbox[0] as unknown as Record<string, unknown>;
    expect(inboxItem.request).toBeUndefined();
    await applyAction(fl, created.id, { action: "claim" });
    expect((await getFor(fl, created.id)).freelancerName).toBe("Fiona");
    expect((await listFor(fl2)).inbox).toHaveLength(0);
    await rejects(applyAction(fl2, created.id, { action: "claim" }), 404);
  });
});

describe("access control", () => {
  it("keeps projects private to their own client and freelancer", async () => {
    const { id } = await linkedProject();
    await rejects(getFor(c2, id), 404); // another client
    await rejects(getFor(fl2, id), 404); // another freelancer
    expect((await listFor(c2)).projects).toHaveLength(0);
    expect((await listFor(fl2)).projects).toHaveLength(0);
    await rejects(applyAction(c2, id, { action: "comment", target: "x", text: "hi" }), 404);
    await rejects(applyAction(fl2, id, { action: "deliverable", op: "add", text: "sneaky" }), 404);
  });

  it("enforces roles on every action", async () => {
    const { id } = await linkedProject();
    await rejects(applyAction(c1, id, { action: "deliverable", op: "add", text: "x" }), 403);
    await rejects(applyAction(c1, id, { action: "submit_brief" }), 403);
    await rejects(applyAction(c1, id, { action: "update_meta", name: "Hijack" }), 403);
    await rejects(applyAction(c1, id, { action: "create_invite", email: "" }), 403);
    await rejects(applyAction(fl, id, { action: "approve", version: 1 }), 403);
    await rejects(applyAction(fl, id, { action: "answer", id: "q", answer: "self-answer" }), 403);
  });

  it("only drafts are deletable and unsent questions are invisible to the client", async () => {
    const { id } = await linkedProject();
    await applyAction(fl, id, { action: "question", op: "add", text: "Draft only?" });
    expect((await getFor(c1, id)).questions).toHaveLength(0);
    const q = (await getFor(fl, id)).questions[0];
    await rejects(applyAction(c1, id, { action: "answer", id: q.id, answer: "peek" }), 404);
  });

  it("invitations work once, only for clients, and do not cross demo and real scopes", async () => {
    const p = await createProject(fl, { name: "Solo", type: "general", description: "A logo and five posts please." });
    const { extra } = await applyAction(fl, p.id, { action: "create_invite", email: "" });
    const token = String(extra!.invitePath).replace("/invite/", "");
    expect(await previewInvite(token)).toMatchObject({ projectName: "Solo" });
    await rejects(acceptInvite(fl2, token), 403);
    const demoClient = await createDemoSession("client");
    await rejects(acceptInvite(demoClient, token), 404);
    await acceptInvite(c1, token);
    expect(await previewInvite(token)).toBeNull();
    await rejects(acceptInvite(c2, token), 404);
    await rejects(applyAction(fl, p.id, { action: "create_invite", email: "" }), 400);
  });

  it("rejects malformed brief content", async () => {
    expect(() => cleanDoc({ type: "script", content: [] })).toThrow();
    const clean = cleanDoc({ type: "doc", content: [{ type: "paragraph", attrs: { onclick: "x" }, content: [{ type: "text", text: "<img src=x onerror=alert(1)>", marks: [{ type: "link" }, { type: "bold" }] }] }] });
    expect(clean).toEqual({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "<img src=x onerror=alert(1)>", marks: [{ type: "bold" }] }] }] });
  });
});

describe("demo isolation", () => {
  it("gives each visit private data and never mixes it with real accounts", async () => {
    const realProject = await createProject(fl, { name: "Real project", type: "website", description: "A real website for a real client." });
    const a = await createDemoSession("client");
    const b = await createDemoSession("freelancer");
    expect(a.ns).not.toBe(b.ns);

    const demoClient = await listFor(a);
    expect(demoClient.projects.length).toBeGreaterThanOrEqual(2);
    expect(demoClient.projects.some((p) => p.status === "awaiting_client")).toBe(true);
    expect(demoClient.projects.every((p) => p.ns === a.ns)).toBe(true);
    expect(demoClient.projects.flatMap((p) => p.questions).length).toBeGreaterThanOrEqual(3);

    const demoFl = await listFor(b);
    expect(demoFl.projects.length).toBeGreaterThanOrEqual(5);
    expect(demoFl.projects.every((p) => p.ns === b.ns)).toBe(true);
    expect(demoFl.projects.some((p) => p.id === realProject.id)).toBe(false);

    // Real users cannot see demo data, and demo users cannot touch real data.
    expect((await listFor(fl)).projects.map((p) => p.id)).toEqual([realProject.id]);
    await rejects(getFor(b, realProject.id), 404);
    await rejects(applyAction(b, realProject.id, { action: "deliverable", op: "add", text: "intrusion" }), 404);
    await rejects(getFor(fl, demoFl.projects[0].id), 404);
    // One demo visit cannot reach another's.
    await rejects(getFor(b, demoClient.projects[0].id), 404);
  });

  it("demo actions work inside the demo, between its client and freelancer", async () => {
    const f = await createDemoSession("freelancer");
    const ns = f.ns!;
    const c = (await (await import("@/lib/server/store")).getStore().get<UserDoc>("users", demoIds(ns).client))!;
    const pending = (await listFor(c)).projects.find((p) => p.status === "awaiting_client")!;
    await applyAction(c, pending.id, { action: "approve", version: 1 });
    expect((await getFor(f, pending.id)).status).toBe("approved");
  });

  it("rebuilds a forgotten demo environment from its namespace", async () => {
    const f = await createDemoSession("freelancer");
    const ns = f.ns!;
    setStore(new MemoryStore());
    await ensureDemo(ns);
    expect((await listFor(f)).projects.length).toBeGreaterThanOrEqual(5);
  });
});

describe("redis store", () => {
  it("speaks the REST protocol", async () => {
    const calls: unknown[][] = [];
    const db = new Map<string, string>();
    const fake = (async (_url: string, init: RequestInit) => {
      const cmd = JSON.parse(String(init.body)) as string[];
      calls.push(cmd);
      expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
      let result: unknown = null;
      if (cmd[0] === "HSET") db.set(cmd[2], cmd[3]);
      if (cmd[0] === "HGET") result = db.get(cmd[2]) ?? null;
      if (cmd[0] === "HDEL") db.delete(cmd[2]);
      if (cmd[0] === "HGETALL") result = [...db].flat();
      return new Response(JSON.stringify({ result }), { status: 200 });
    }) as unknown as typeof fetch;
    const s = new RedisRestStore("https://redis.test", "tok", fake);
    await s.put("projects", "a", { n: 1 });
    await s.put("projects", "b", { n: 2 });
    expect(await s.get("projects", "a")).toEqual({ n: 1 });
    expect(await s.list("projects")).toHaveLength(2);
    await s.del("projects", "a");
    expect(await s.get("projects", "a")).toBeNull();
    expect(calls[0][0]).toBe("HSET");
    expect(s.persistent).toBe(true);
  });
});

describe("postgres store", () => {
  it("creates its table once and reads, writes, lists and deletes documents", async () => {
    const rows = new Map<string, unknown>();
    const seen: string[] = [];
    const query = async (text: string, params: unknown[] = []) => {
      seen.push(text.split(" ").slice(0, 3).join(" "));
      if (text.startsWith("CREATE TABLE")) return [];
      if (text.startsWith("INSERT")) { rows.set(`${params[0]}/${params[1]}`, JSON.parse(String(params[2]))); return []; }
      if (text.startsWith("DELETE")) { rows.delete(`${params[0]}/${params[1]}`); return []; }
      if (text.includes("AND id")) { const v = rows.get(`${params[0]}/${params[1]}`); return v ? [{ doc: v }] : []; }
      return [...rows].filter(([k]) => k.startsWith(`${params[0]}/`)).map(([, doc]) => ({ doc }));
    };
    const s = new PostgresStore(query);
    await s.put("projects", "a", { n: 1 });
    await s.put("projects", "b", { n: 2 });
    await s.put("users", "u", { n: 3 });
    expect(await s.get("projects", "a")).toEqual({ n: 1 });
    expect(await s.list("projects")).toHaveLength(2);
    await s.del("projects", "a");
    expect(await s.get("projects", "a")).toBeNull();
    expect(seen.filter((t) => t.startsWith("CREATE")).length).toBe(1);
    expect(s.persistent).toBe(true);
  });

  it("retries the table setup after a failed first attempt", async () => {
    let n = 0;
    const s = new PostgresStore(async (text) => {
      if (text.startsWith("CREATE") && n++ === 0) throw new Error("db asleep");
      return [];
    });
    await expect(s.get("a", "b")).rejects.toThrow("db asleep");
    await expect(s.get("a", "b")).resolves.toBeNull();
  });
});
