import { createTestDb } from "../src/lib/db/client";

const { client, db } = await createTestDb();
const tables = await client.query(
  "select count(*)::int as n from information_schema.tables where table_schema='public'",
);
const rls = await client.query(
  "select count(*)::int as n from pg_tables where schemaname='public' and rowsecurity",
);
const { sql } = await import("drizzle-orm");
const probe = await db.execute(sql`select current_setting('app.store_id', true) as tenant`);
console.log(JSON.stringify({ tables: tables.rows, rlsTables: rls.rows, probe: probe.rows }));
await client.close();
