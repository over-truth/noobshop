import path from "node:path";
import { getClient, getDb } from "../src/lib/db/client";

// Creates a login session for a user and prints the cookie value. Used to
// verify authenticated pages from scripts and E2E tests.
const root = path.resolve(import.meta.dirname, "..");
process.chdir(root);
const email = process.argv[2] ?? "demo@noobshop.dev";
const client = await getClient();
const db = await getDb();
const schema = await import("../src/lib/db/schema");
const { eq } = await import("drizzle-orm");
const { newToken, sha256 } = await import("../src/lib/crypto");
const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
if (!user) {
  console.error("user not found");
  process.exit(1);
}
const token = newToken();
await db.insert(schema.sessions).values({ userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 30 * 86400_000) });
const memberships = await db.execute(
  (await import("drizzle-orm")).sql`select store_id from memberships where user_id = ${user.id} limit 1`,
);
const storeId = (memberships.rows[0] as { store_id?: string })?.store_id;
console.log(JSON.stringify({ token, storeId }));
await client.close();
