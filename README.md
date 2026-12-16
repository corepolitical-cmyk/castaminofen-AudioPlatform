# Castaminofen

Castaminofen is a bilingual English/Persian audio platform monorepo. The workspace contains a Next.js web/PWA client, a NestJS API, a BullMQ worker, and shared packages for UI and configuration.

Implemented areas include account and session management, creator organizations and RBAC, podcast and episode catalog data, RSS ingestion, listener libraries and progress, Creator Studio, social posts and discussions, direct messages, groups, notifications, and platform administration.

## Technology

- **Web:** Next.js 16, React 19, TypeScript, Tailwind CSS, `next-intl`
- **API:** NestJS 12, Prisma 7, PostgreSQL 17
- **Worker:** BullMQ, Redis 7
- **Storage:** S3-compatible object storage; Docker Compose includes MinIO for local development
- **Workspace:** pnpm 10, Turborepo 2

## Prerequisites

- Node.js 22.12 or newer
- pnpm 10.32.1
- Docker Engine with the Compose plugin

## Local setup

```bash
cp .env.example .env
pnpm install --frozen-lockfile
pnpm infra:up
pnpm --filter @castaminofen/api db:generate
pnpm db:deploy
pnpm admin:bootstrap
pnpm dev
```

Local endpoints:

- Web: `http://localhost:3000/en` and `http://localhost:3000/fa`
- API: `http://localhost:4000/api/v1`
- Swagger: `http://localhost:4000/api/docs`
- PostgreSQL: `localhost:5432`
- Redis: `localhost:6390`
- MinIO: `localhost:9000`; console at `localhost:9001`

Use `.env.example` as the environment-variable reference. Change all development credentials before shared or production deployment. The initial administrator bootstrap requires the database and migration setup; see [the administrator setup guide](docs/setup/admin-user-fa.md).

## Verification

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

The CI workflow also validates Prisma, applies migrations to PostgreSQL, runs unit/integration test jobs, builds the API and web app, audits production dependencies, and scans for secrets. Static verification scripts are available through the root `phase*`, `audio*`, `social*`, `messaging*`, `groups-notifications*`, and `production-hardening*` package scripts.

Email delivery, production media transcoding/hosting, production secrets, staging, backups, and external deployment infrastructure must be configured and verified separately; they are not implied by local Docker services.

## Documentation

Start with the [documentation index](docs/README.md) or the [52-section product and system specification](docs/SPEC.md). The index links to setup, architecture, API, database, security, testing, deployment, and implementation history.
