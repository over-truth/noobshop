# noobshop backend (Java 21 + Spring Boot 3)

Production backend that implements the same contract as the TypeScript
prototype: `openapi.yaml` at the repository root. Multi-tenant Postgres with
row-level security (`store_id` on every tenant table, `app.store_id` session
setting).

## Requirements

- Java 21, Maven 3.9+
- Postgres 15+

## Run

```bash
cd backend-java
mvn spring-boot:run
```

Environment variables:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | `jdbc:postgresql://host:5432/noobshop` |
| `DATABASE_USER` / `DATABASE_PASSWORD` | Postgres credentials |
| `NOOBSHOP_SECRET_KEY` | Key for encrypting merchant Stripe secrets |
| `RESEND_API_KEY` | Transactional email (optional) |

## Layout

```
src/main/java/dev/noobshop/
  api/        REST controllers (public API v1 + admin)
  domain/     entities, repositories, services
  security/   sessions, API key auth, tenant context
  theme/      section registry and storefront rendering contract
src/main/resources/
  db/migration/   Flyway migrations (same schema as web/migrations)
```

## Status

Skeleton with the tenancy model, API key authentication and the public API
surface from `openapi.yaml`. Business logic is ported from the prototype as the
contract stabilizes.
