# Self-hosting noobshop

noobshop is designed so a merchant can run it themselves: no proprietary
services, no lock-in.

## Docker Compose (prototype)

The current prototype ships with an embedded Postgres (PGlite) whose data
directory is a Docker volume, so one container is enough:

```bash
docker compose -f deploy/docker-compose.yml up -d --build
```

Then open http://localhost:3000, register a store, and configure it in the
admin. Set `NOOBSHOP_SECRET_KEY` to a long random string (encrypts merchant
Stripe keys) and keep the `app-data` volume backed up.

## Production: TypeScript backend + Postgres (least-privilege app role)

The production path runs the Next.js server against a served Postgres
(15+) with **two** connections:

- `DATABASE_URL` — the table-owner (migrator) connection. Used only by
  seed/migration scripts (`scripts/seed.ts`, `migratePostgres`). Treat as a
  privileged credential and do not expose it to the web process env in
  hosted environments if your platform allows splitting env between jobs.
- `APP_DATABASE_URL` — the runtime connection for the web server, as the
  least-privilege `noobshop_app` role (NOSUPERUSER, NOBYPASSRLS, DML grants
  only). Tenant isolation relies on Postgres row-level security
  (`FORCE ROW LEVEL SECURITY` + `tenant_isolation` policies), which a
  superuser connection would bypass entirely — always run the server as
  the app role in production. If `APP_DATABASE_URL` is unset the server
  falls back to `DATABASE_URL` (local development only).

Setup:

```bash
# 1. Create the database and apply migrations + demo seed as the owner
DATABASE_URL=postgresql://owner:secret@localhost:5432/noobshop \
  pnpm --filter web exec tsx scripts/seed.ts

# 2. Provision the app role (idempotent; rotates the password on re-run)
DATABASE_URL=postgresql://owner:secret@localhost:5432/noobshop \
APP_DB_PASSWORD='a-long-random-password' \
  pnpm --filter web exec tsx scripts/create-app-role.ts
# -> prints APP_DATABASE_URL=postgresql://noobshop_app:...@...

# 3. Build and start the server as the app role
pnpm --filter web build
DATABASE_URL=postgresql://owner:secret@localhost:5432/noobshop \
APP_DATABASE_URL=postgresql://noobshop_app:'a-long-random-password'@localhost:5432/noobshop \
  pnpm --filter web start
```

Re-run step 2 after applying new migrations that create tables on an
existing database (default privileges cover future tables, but re-running
is harmless). Operator scripts other than seed (e.g. `scripts/api-key.ts`)
also assume the owner/PGlite connection and are not part of the runtime.

## Production backend (Java + Postgres)

`backend-java/` targets a standard Postgres 15+ deployment:

```bash
cd backend-java
DATABASE_URL=jdbc:postgresql://localhost:5432/noobshop \
DATABASE_USER=noobshop DATABASE_PASSWORD=secret \
mvn spring-boot:run
```

Flyway applies the same schema and row-level security policies as the
prototype, so data exported from one deployment imports into the other.

## Moving a store

1. Admin → 设置 → 数据导出 → 全量导出 JSON (or 店面静态站点 ZIP).
2. On the new deployment: Admin → 设置 → 数据导出 → 导入导出文件.

Media files are referenced by URL; copy them to your own storage and update
the URLs if you leave the original host.

## Requirements checklist

- [ ] A domain (store subdomain or custom domain)
- [ ] Stripe account for payments (merchant-owned keys)
- [ ] Optional: Resend API key for transactional email
- [ ] Backups of the data volume / Postgres
