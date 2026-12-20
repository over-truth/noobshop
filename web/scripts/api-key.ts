import path from "node:path";
import { getClient, getDb } from "../src/lib/db/client";

// Creates an API key for the demo store and prints it once (like the admin UI).
const root = path.resolve(import.meta.dirname, "..");
process.chdir(root);
const client = await getClient();
const db = await getDb();
const schema = await import("../src/lib/db/schema");
const { eq, sql } = await import("drizzle-orm");
const { newToken, sha256 } = await import("../src/lib/crypto");
const [store] = await db.select().from(schema.stores).where(eq(schema.stores.slug, "demo"));
const raw = `nsk_${newToken(24)}`;
await db.insert(schema.apiKeys).values({ storeId: store.id, name: "Script key", keyPrefix: raw.slice(0, 12), keyHash: sha256(raw), scopes: ["read_write"] });
const resolved = await db.execute(sql`select noobshop_store_for_api_key(${raw.slice(0, 12)}, ${sha256(raw)}) as store_id`);
console.log(`KEY ${raw}`);
console.log(`STORE ${(resolved.rows[0] as { store_id: string }).store_id}`);
await client.close();
