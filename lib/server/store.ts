/**
 * A tiny document store with three backends:
 *  - Redis over REST (Upstash / Vercel KV) when UPSTASH_REDIS_REST_URL or KV_REST_API_URL is set. Durable.
 *  - Postgres over HTTPS (Neon, through Vercel Storage) when DATABASE_URL is set. Durable and shared by every server instance.
 *  - A JSON file on disk otherwise. Durable when DATA_DIR points at a persistent disk or when running locally;
 *    on serverless hosts the disk is temporary, which `persistent` reports as false.
 */
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

export interface Store {
  readonly kind: "redis" | "postgres" | "file" | "memory";
  readonly persistent: boolean;
  get<T>(coll: string, id: string): Promise<T | null>;
  put<T>(coll: string, id: string, doc: T): Promise<void>;
  del(coll: string, id: string): Promise<void>;
  list<T>(coll: string): Promise<T[]>;
}

class MemoryStore implements Store {
  kind: "memory" | "file" = "memory";
  persistent = false;
  protected data = new Map<string, Map<string, string>>();
  protected coll(c: string) {
    let m = this.data.get(c);
    if (!m) this.data.set(c, (m = new Map()));
    return m;
  }
  async get<T>(c: string, id: string) {
    const v = this.coll(c).get(id);
    return v ? (JSON.parse(v) as T) : null;
  }
  async put<T>(c: string, id: string, doc: T) {
    this.coll(c).set(id, JSON.stringify(doc));
  }
  async del(c: string, id: string) {
    this.coll(c).delete(id);
  }
  async list<T>(c: string) {
    return [...this.coll(c).values()].map((v) => JSON.parse(v) as T);
  }
}

class FileStore extends MemoryStore {
  kind = "file" as const;
  private loaded = false;
  private chain: Promise<unknown> = Promise.resolve();
  constructor(private dir: string, persistent: boolean) {
    super();
    this.persistent = persistent;
  }
  private get file() {
    return path.join(this.dir, "briefready.json");
  }
  private async load() {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const raw = JSON.parse(await fs.readFile(this.file, "utf8")) as Record<string, Record<string, string>>;
      for (const [c, rows] of Object.entries(raw)) this.data.set(c, new Map(Object.entries(rows)));
    } catch {
      /* first run */
    }
  }
  private flush() {
    const snapshot: Record<string, Record<string, string>> = {};
    for (const [c, m] of this.data) snapshot[c] = Object.fromEntries(m);
    this.chain = this.chain.then(async () => {
      try {
        await fs.mkdir(this.dir, { recursive: true });
        const tmp = this.file + ".tmp";
        await fs.writeFile(tmp, JSON.stringify(snapshot));
        await fs.rename(tmp, this.file);
      } catch (err) {
        console.error("[store] could not write to disk, continuing in memory:", (err as Error).message);
        this.persistent = false;
      }
    });
    return this.chain;
  }
  async get<T>(c: string, id: string) {
    await this.load();
    return super.get<T>(c, id);
  }
  async list<T>(c: string) {
    await this.load();
    return super.list<T>(c);
  }
  async put<T>(c: string, id: string, doc: T) {
    await this.load();
    await super.put(c, id, doc);
    await this.flush();
  }
  async del(c: string, id: string) {
    await this.load();
    await super.del(c, id);
    await this.flush();
  }
}

export class RedisRestStore implements Store {
  kind = "redis" as const;
  persistent = true;
  constructor(private url: string, private token: string, private fetcher: typeof fetch = fetch) {}
  private async cmd(args: (string | number)[]): Promise<unknown> {
    const res = await this.fetcher(this.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(args),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as { result?: unknown; error?: string };
    if (!res.ok || data.error) throw new Error(`Redis error: ${data.error ?? res.status}`);
    return data.result;
  }
  private key(c: string) {
    return `briefready:${c}`;
  }
  async get<T>(c: string, id: string) {
    const v = (await this.cmd(["HGET", this.key(c), id])) as string | null;
    return v ? (JSON.parse(v) as T) : null;
  }
  async put<T>(c: string, id: string, doc: T) {
    await this.cmd(["HSET", this.key(c), id, JSON.stringify(doc)]);
  }
  async del(c: string, id: string) {
    await this.cmd(["HDEL", this.key(c), id]);
  }
  async list<T>(c: string) {
    const flat = ((await this.cmd(["HGETALL", this.key(c)])) as string[] | null) ?? [];
    const out: T[] = [];
    for (let i = 1; i < flat.length; i += 2) out.push(JSON.parse(flat[i]) as T);
    return out;
  }
}

type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

/** One table of JSON documents keyed by (collection, id). The table is created on first use. */
export class PostgresStore implements Store {
  kind = "postgres" as const;
  persistent = true;
  private ready?: Promise<void>;
  constructor(private query: Query) {}
  private init() {
    this.ready ??= this.query(
      "CREATE TABLE IF NOT EXISTS br_docs (coll text NOT NULL, id text NOT NULL, doc jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (coll, id))"
    ).then(
      () => undefined,
      (err) => {
        this.ready = undefined;
        throw err;
      }
    );
    return this.ready;
  }
  async get<T>(c: string, id: string) {
    await this.init();
    const rows = await this.query("SELECT doc FROM br_docs WHERE coll = $1 AND id = $2", [c, id]);
    return rows[0] ? (rows[0].doc as T) : null;
  }
  async put<T>(c: string, id: string, doc: T) {
    await this.init();
    await this.query(
      "INSERT INTO br_docs (coll, id, doc) VALUES ($1, $2, $3::jsonb) ON CONFLICT (coll, id) DO UPDATE SET doc = EXCLUDED.doc, updated_at = now()",
      [c, id, JSON.stringify(doc)]
    );
  }
  async del(c: string, id: string) {
    await this.init();
    await this.query("DELETE FROM br_docs WHERE coll = $1 AND id = $2", [c, id]);
  }
  async list<T>(c: string) {
    await this.init();
    const rows = await this.query("SELECT doc FROM br_docs WHERE coll = $1", [c]);
    return rows.map((r) => r.doc as T);
  }
}

function neonQuery(url: string): Query {
  // Loaded on demand so local runs without a database never touch the driver.
  let sql: ((text: string, params?: unknown[]) => Promise<unknown>) | undefined;
  return async (text, params) => {
    if (!sql) {
      const { neon } = await import("@neondatabase/serverless");
      const client = neon(url);
      sql = (t, p) => client.query(t, p);
    }
    return (await sql(text, params)) as Record<string, unknown>[];
  };
}

function create(): Store {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) return new RedisRestStore(url, token);
  const pg = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (pg) return new PostgresStore(neonQuery(pg));
  const prod = process.env.NODE_ENV === "production";
  if (process.env.DATA_DIR) return new FileStore(process.env.DATA_DIR, true);
  return new FileStore(prod ? path.join(os.tmpdir(), "briefready-data") : path.join(process.cwd(), ".data"), !prod);
}

const g = globalThis as unknown as { __brStore?: Store };
export function getStore(): Store {
  return (g.__brStore ??= create());
}

/** For tests. */
export function setStore(s: Store | undefined) {
  g.__brStore = s;
}
export { MemoryStore };
