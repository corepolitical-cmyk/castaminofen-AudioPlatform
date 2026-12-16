# Deployment guide

## Local development

Use Docker Compose and the root `.env` for PostgreSQL, Redis, and MinIO.

```bash
pnpm infra:up
pnpm db:deploy
pnpm dev
```

## CI

GitHub Actions validates lockfiles, Prisma, formatting, lint, typecheck, migrations, unit/integration tests, builds, dependency audit, and secret scanning.

## Production boundary

No production hosting topology is fully implemented or verified in this repository. Before production:

- provide PostgreSQL over TLS
- provide Redis over TLS
- configure HTTPS S3 storage and least-privilege credentials
- configure transactional email
- configure JWT/IP secrets and exact web origins
- disable/deactivate development-only behavior
- create backup and restore procedures
- configure monitoring and staging smoke/load checks

Run migrations with `pnpm db:deploy`. Do not use local Docker credentials in production.
