# noobshop

Merchant-owned commerce: a decentralized-friendly e-commerce site builder for
cross-border DTC sellers. Your store, your data, your API.

- 英文店面前台 + 中文商家后台
- 商家主权：全量数据导出、开放 API、店面静态导出、后台迁移、自托管
- 订阅制 SaaS（商家自带 Stripe 收款）

## Repository layout

| Path | What |
| --- | --- |
| `web/` | Next.js 16 full-stack prototype (storefront + admin + API) |
| `backend-java/` | Java 21 + Spring Boot 3 production backend skeleton |
| `cli/` | `noobshop-theme` theme CLI (push/validate theme packages) |
| `theme-sdk/` | Theme package contract and validator |
| `openapi.yaml` | Public API contract shared by both backends |
| `deploy/` | Docker Compose and self-hosting guide |
| `docs/` | Product and technical plan |
| `scripts/` | Repo tooling (migrations bundling, import fixes) |

## Quick start (prototype)

```bash
pnpm install
pnpm --filter web exec tsx scripts/seed.ts   # demo store: demo@noobshop.dev / demo12345
pnpm --filter web dev                        # http://localhost:3000
```

Storefront: http://localhost:3000 · Merchant admin: http://localhost:3000/admin
(or /login). The checkout works in simulated test mode without Stripe keys;
add real Stripe test keys in Admin → 设置 → 支付.

## Tests

```bash
pnpm --filter web exec vitest run    # unit + integration (RLS, discounts, shipping, webhooks, export/import, media, maintenance)
pnpm --filter web exec playwright test   # E2E: browse -> cart -> checkout -> order in admin
```

Java backend (JDK 21 + Maven):

```bash
cd backend-java && mvn test
```

## Media storage

Uploads work out of the box on local disk (`.data/media`). For object storage
set `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (and
optionally `S3_ENDPOINT`, `S3_PUBLIC_URL` for R2/MinIO/OSS).

## Docs

- [Product and technical plan](docs/产品与技术方案.md)
- [Self-hosting](deploy/SELF-HOSTING.md)
- [Public API contract](openapi.yaml)
