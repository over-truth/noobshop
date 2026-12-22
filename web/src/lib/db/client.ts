import { mkdirSync } from "node:fs";
import path from "node:path";
import { AsyncLocalStorage } from "node:async_hooks";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { MIGRATIONS } from "./migrations.generated";

// ---------------------------------------------------------------------------
// Database access.
//
// - DATABASE_URL set: a served Postgres (self-hosting / production), using the
//   postgres.js driver with a connection pool. DATABASE_URL is the migration
//   (owner) connection used by seed/migrate scripts; the web server prefers
//   APP_DATABASE_URL — a least-privilege, non-superuser app role — when set,
//   so RLS is actually enforced at runtime. Either variable alone works for
//   local development.
// - Otherwise: embedded Postgres (PGlite) with a file-backed data dir, for
//   local development and the prototype.
//
// PGlite has a single connection, so concurrent work (Next renders layouts
// and pages in parallel) must not interleave transactions. A reentrant async
// mutex serializes database work: a whole transaction holds the lock, and
// queries issued inside it re-enter without waiting.
// ---------------------------------------------------------------------------

type PgliteDb = ReturnType<typeof drizzlePglite<typeof schema>>;
type PostgresDb = ReturnType<typeof drizzlePostgres<typeof schema>>;
export type Db = PgliteDb & PostgresDb;

const globalForDb = globalThis as unknown as {
  __noobshopDb?: Db;
  __noobshopDbInit?: Promise<Db>;
  __noobshopClient?: PGlite;
  __noobshopClientInit?: Promise<PGlite>;
  __noobshopQueue?: Promise<unknown>;
};

const lockContext = new AsyncLocalStorage<number>();

let lockTimeoutOverride: number | undefined;

// Tests use this to fail fast instead of waiting the default timeout.
export function setDbLockTimeout(ms: number | undefined) {
  lockTimeoutOverride = ms;
}

function getQueue(): Promise<unknown> {
  globalForDb.__noobshopQueue ??= Promise.resolve();
  return globalForDb.__noobshopQueue;
}

function setQueue(p: Promise<unknown>) {
  globalForDb.__noobshopQueue = p;
}

export function withDbLock<T>(fn: () => Promise<T>): Promise<T> {
  const held = lockContext.getStore();
  if (held) return fn();
  const debug = process.env.NOOBSHOP_DB_DEBUG === "1";
  const started = Date.now();
  const ticket = ++lockTicket;
  const timeoutMs = lockTimeoutOverride ?? Number(process.env.NOOBSHOP_DB_LOCK_TIMEOUT_MS ?? 40_000);
  if (debug) console.log(`[db] acquire #${ticket}`);
  const run = getQueue().then(() => {
    if (debug) console.log(`[db] acquired #${ticket} after ${Date.now() - started}ms`);
    const work = lockContext.run(ticket, fn);
    // Safety net on top of Postgres' own statement timeout: a waiter fails
    // with a clear error instead of queueing forever.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("DB_LOCK_TIMEOUT")), timeoutMs);
    });
    return Promise.race([work, timeout])
      .finally(() => {
        if (timer) clearTimeout(timer);
        if (debug) console.log(`[db] released #${ticket} after ${Date.now() - started}ms`);
      });
  });
  setQueue(run.then(() => undefined, () => undefined));
  return run;
}

let lockTicket = 0;

function dataDir(): string {
  return process.env.PGLITE_DATA_DIR ?? path.join(process.cwd(), ".data", "pglite");
}

// Optional statement hook for tests (e.g. to observe issued statements).
let statementHook: ((sql: string) => void) | null = null;

export function setStatementHook(hook: ((sql: string) => void) | null) {
  statementHook = hook;
}

function hookedClient(client: PGlite): PGlite {
  const rawQuery = client.query.bind(client);
  const rawExec = client.exec.bind(client);
  const debug = () => process.env.NOOBSHOP_DB_DEBUG === "1";
  client.query = ((...args: Parameters<typeof rawQuery>) => {
    statementHook?.(String(args[0]));
    if (debug()) console.log(`[sql] ${String(args[0]).replace(/\s+/g, " ").slice(0, 160)}`);
    return withDbLock(() => rawQuery(...args));
  }) as typeof client.query;
  client.exec = ((...args: Parameters<typeof rawExec>) => {
    statementHook?.(String(args[0]));
    if (debug()) console.log(`[sql] ${String(args[0]).replace(/\s+/g, " ").slice(0, 160)}`);
    return withDbLock(() => rawExec(...args));
  }) as typeof client.exec;
  return client;
}

// Runtime connection for the web server: least-privilege app role first.
export function runtimeDatabaseUrl(): string | undefined {
  return process.env.APP_DATABASE_URL ?? process.env.DATABASE_URL;
}

// Migration (table-owner) connection for seed/migrate scripts.
export function migrationDatabaseUrl(): string | undefined {
  return process.env.DATABASE_URL ?? process.env.APP_DATABASE_URL;
}

export function usingPostgres(): boolean {
  return Boolean(runtimeDatabaseUrl());
}

// Raw SQL through the active driver. postgres.js resolves to the row array
// itself while PGlite resolves to { rows }; this normalizes both (and any
// wrapper that exposes `.rows`) so callers always read rows safely.
export async function rawQuery<T = Record<string, unknown>>(
  db: Db,
  query: Parameters<Db["execute"]>[0],
): Promise<T[]> {
  const result = (await db.execute(query)) as unknown;
  if (Array.isArray(result)) return result as T[];
  const rows = (result as { rows?: T[] } | undefined)?.rows;
  return rows ?? [];
}

export async function getClient(): Promise<PGlite> {
  if (globalForDb.__noobshopClient) return globalForDb.__noobshopClient;
  // Next renders layouts and pages concurrently: without a shared init promise
  // two requests would each open the same data directory and deadlock.
  globalForDb.__noobshopClientInit ??= (async () => {
    const dir = dataDir();
    if (dir !== "memory://") mkdirSync(dir, { recursive: true });
    const client = new PGlite(dir);
    await client.waitReady;
    // Aborted requests can leave a transaction open on the single connection,
    // blocking every later query. Postgres-native timeouts guarantee such a
    // transaction is rolled back instead of hanging the server forever.
    await client.exec(`SET statement_timeout = '20s'; SET idle_in_transaction_session_timeout = '15s';`);
    // Every statement is serialized unless it runs inside a locked transaction.
    hookedClient(client);
    globalForDb.__noobshopClient = client;
    return client;
  })();
  return globalForDb.__noobshopClientInit;
}

export async function getDb(): Promise<Db> {
  if (globalForDb.__noobshopDb) return globalForDb.__noobshopDb;
  if (globalForDb.__noobshopDbInit) return globalForDb.__noobshopDbInit;
  globalForDb.__noobshopDbInit = (async () => {
    const url = runtimeDatabaseUrl();
    if (url) {
      const client = postgres(url, { max: 10 });
      const db = drizzlePostgres(client, { schema }) as unknown as Db;
      globalForDb.__noobshopDb = db;
      return db;
    }
    const client = await getClient();
    const db = drizzlePglite(client, { schema }) as unknown as Db;
    globalForDb.__noobshopDb = db;
    return db;
  })();
  return globalForDb.__noobshopDbInit;
}

// Runs every generated migration exactly once (idempotent via migration log table).
export async function migrate(client?: PGlite): Promise<void> {
  const c = client ?? (await getClient());
  await c.exec(
    `CREATE TABLE IF NOT EXISTS _noobshop_migrations (
       id text PRIMARY KEY,
       applied_at timestamptz NOT NULL DEFAULT now()
     );`,
  );
  for (const m of MIGRATIONS) {
    const applied = await c.query(`SELECT 1 FROM _noobshop_migrations WHERE id = $1`, [m.id]);
    if ((applied?.rows?.length ?? 0) > 0) continue;
    await c.exec("BEGIN");
    try {
      await c.exec(m.sql);
      await c.query(`INSERT INTO _noobshop_migrations (id) VALUES ($1)`, [m.id]);
      await c.exec("COMMIT");
    } catch (err) {
      await c.exec("ROLLBACK");
      throw err;
    }
  }
}

// Applies migrations to a served Postgres (used by self-hosted deployments).
// Runs over the migration (owner) connection: DDL and FORCE ROW LEVEL
// SECURITY both require the table owner.
export async function migratePostgres(): Promise<void> {
  const url = migrationDatabaseUrl();
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = postgres(url, { max: 1 });
  try {
    await client`CREATE TABLE IF NOT EXISTS _noobshop_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`;
    for (const m of MIGRATIONS) {
      const applied = await client`SELECT 1 FROM _noobshop_migrations WHERE id = ${m.id}`;
      if (applied.length > 0) continue;
      await client.begin(async (tx) => {
        await tx.unsafe(m.sql);
        await tx`INSERT INTO _noobshop_migrations (id) VALUES (${m.id})`;
      });
    }
  } finally {
    await client.end();
  }
}

// In-memory database for tests. It is installed as the process-wide instance
// so helpers that call getDb() (e.g. withStore) run against the same database.
export async function createTestDb(): Promise<{ client: PGlite; db: Db }> {
  const client = new PGlite("memory://");
  await client.waitReady;
  await migrate(client);
  const db = drizzlePglite(client, { schema }) as unknown as Db;
  hookedClient(client);
  globalForDb.__noobshopClient = client;
  globalForDb.__noobshopDb = db;
  globalForDb.__noobshopClientInit = Promise.resolve(client);
  globalForDb.__noobshopDbInit = Promise.resolve(db);
  return { client, db };
}
