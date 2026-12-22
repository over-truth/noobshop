import path from "node:path";
import postgres from "postgres";
import { migrationDatabaseUrl } from "../src/lib/db/client";

// Provisions the least-privilege runtime database role.
//
// The web server should connect as this role (APP_DATABASE_URL), never as
// the table owner or a superuser: superusers bypass row-level security
// entirely, and owners bypass it unless FORCE is set. This role is
// explicitly NOSUPERUSER / NOBYPASSRLS with only DML grants, so TENANT
// policies in the migrations are always enforced for application traffic.
//
// Usage (after migrations have been applied with the owner connection):
//   DATABASE_URL=postgresql://owner:...@host:5432/noobshop \
//   APP_DB_PASSWORD='...' \
//   pnpm --filter web exec tsx scripts/create-app-role.ts
// APP_DB_USER defaults to "noobshop_app". Idempotent: re-running rotates
// the password and re-applies grants (also needed after new migrations
// create tables, though default privileges cover future tables).

const root = path.resolve(import.meta.dirname, "..");
process.chdir(root);

const ownerUrl = migrationDatabaseUrl();
if (!ownerUrl || !process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL (owner connection) is required to provision the app role");
}
const appUser = process.env.APP_DB_USER ?? "noobshop_app";
if (!/^[a-z_][a-z0-9_]*$/.test(appUser)) {
  throw new Error(`APP_DB_USER must be a plain identifier, got: ${appUser}`);
}
const appPassword = process.env.APP_DB_PASSWORD ?? "";
if (appPassword.length < 8) {
  throw new Error("APP_DB_PASSWORD must be set and at least 8 characters");
}
// CREATE/ALTER ROLE cannot take bind parameters for the password; quote it
// as a SQL string literal with single quotes doubled.
const passwordLiteral = `'${appPassword.replaceAll("'", "''")}'`;

const sql = postgres(ownerUrl, { max: 1 });
try {
  const [{ current_database }] = await sql`select current_database()`;
  const [{ exists }] = await sql`select exists (select 1 from pg_roles where rolname = ${appUser}) as exists`;

  if (!exists) {
    await sql.unsafe(`CREATE ROLE ${appUser} LOGIN PASSWORD ${passwordLiteral}`);
    console.log(`created role ${appUser}`);
  }
  await sql.unsafe(
    `ALTER ROLE ${appUser} WITH LOGIN PASSWORD ${passwordLiteral} NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`,
  );
  await sql.unsafe(`GRANT CONNECT ON DATABASE ${current_database} TO ${appUser}`);
  await sql.unsafe(`GRANT USAGE ON SCHEMA public TO ${appUser}`);
  await sql.unsafe(`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${appUser}`);
  await sql.unsafe(`GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO ${appUser}`);
  await sql.unsafe(`GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO ${appUser}`);
  // Future tables created by this owner get the same grants automatically.
  await sql.unsafe(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${appUser}`);
  await sql.unsafe(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO ${appUser}`);
  await sql.unsafe(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO ${appUser}`);

  const appUrl = new URL(ownerUrl);
  appUrl.username = appUser;
  appUrl.password = appPassword;
  console.log(`role ${appUser} ready on database ${current_database} (NOSUPERUSER, NOBYPASSRLS, DML grants applied)`);
  console.log(`APP_DATABASE_URL=${appUrl.toString()}`);
} finally {
  await sql.end();
}
