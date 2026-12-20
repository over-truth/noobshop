import path from "node:path";
import { getClient, getDb } from "../src/lib/db/client";

const root = path.resolve(import.meta.dirname, "..");
process.chdir(root);
const client = await getClient();
const db = await getDb();
const { sql } = await import("drizzle-orm");
try {
  const result = await db.execute(sql`select 1 as one`);
  console.log("direct execute:", JSON.stringify(result));
} catch (err) {
  console.log("direct execute error:", err instanceof Error ? err.message : err);
}
// What does the transaction wrapper return for execute?
try {
  const inTx = await db.transaction(async (tx) => tx.execute(sql`select 2 as two`));
  console.log("in transaction:", JSON.stringify(inTx));
} catch (err) {
  console.log("in transaction error:", err instanceof Error ? err.message : err);
}
await client.close();
