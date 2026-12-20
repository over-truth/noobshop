import path from "node:path";
import { rmSync, readdirSync, readFileSync } from "node:fs";
import { getClient } from "../src/lib/db/client";

// Exercises the static storefront export against the demo store.
const root = path.resolve(import.meta.dirname, "..");
process.chdir(root);
const client = await getClient();
const { getDb } = await import("../src/lib/db/client");
const db = await getDb();
const schema = await import("../src/lib/db/schema");
const { eq } = await import("drizzle-orm");
const [store] = await db.select().from(schema.stores).where(eq(schema.stores.slug, "demo"));
if (!store) throw new Error("run scripts/seed.ts first");
const { runStaticExport } = await import("../src/lib/export-runner");
const out = path.join(root, ".data", "static-export-check");
rmSync(out, { recursive: true, force: true });
const { files } = await runStaticExport(store.id, out);
const index = readFileSync(path.join(out, "index.html"), "utf8");
console.log(JSON.stringify({ files: files.slice(0, 12), count: files.length, hasHero: index.includes("New season"), hasProduct: index.includes("Linen Tote") }));
await client.close();
