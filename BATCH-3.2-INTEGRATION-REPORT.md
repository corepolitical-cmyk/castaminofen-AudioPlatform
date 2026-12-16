# Batch 3.2 Integration Report

## Infrastructure

- PostgreSQL: Docker `postgres:17-alpine`, resolved `17.12`
- Redis: Docker `redis:7-alpine`, resolved Redis CLI `7.4.12`
- Database: fresh disposable `castaminofen_test` on host port `5433`
- Redis: isolated host port `6391`
- Node.js: `v24.22.2`
- pnpm: `10.32.1`

## Verified Integration Execution

| Command                                                                                                                  | Working directory | Exit | Result                              |
| ------------------------------------------------------------------------------------------------------------------------ | ----------------- | ---: | ----------------------------------- |
| `DATABASE_URL=postgresql://postgres:postgres@localhost:5433/castaminofen_test pnpm --filter @castaminofen/api db:deploy` | repository root   |    0 | PASS, 17 migrations applied         |
| `DATABASE_URL=... RUN_POSTGRES_INTEGRATION=true RUN_REDIS_INTEGRATION=true pnpm --filter @castaminofen/api test`         | repository root   |    0 | PASS, 19 files, 108 tests, 0 failed |

The expanded suite executed five real HTTP/PostgreSQL cases:

1. Refresh rotation, old-token rejection, replay detection and session revocation.
2. Email verification success, invalid/expired/reused tokens and resend cooldown.
3. Enumeration-safe password recovery, reset success, invalid/expired/reused reset, password hash change and session revocation.
4. Invitation validation privacy, mismatch, expired/revoked/accepted/replay behavior and resend restrictions.
5. Cross-organization and role boundaries, role-escalation rejection and membership-removal access loss.

The Redis recovery suite also executed and passed.

## Migration Verification

- Migration count: 17
- Fresh database migration result: all 17 applied successfully
- Migration status: database schema up to date

## Exact Local Command

```bash
docker run -d --rm --name batch32-postgres \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=castaminofen_test \
  -p 5433:5432 postgres:17-alpine
docker run -d --rm --name batch32-redis -p 6391:6379 redis:7-alpine
DATABASE_URL=postgresql://postgres:postgres@localhost:5433/castaminofen_test pnpm --filter @castaminofen/api db:deploy
DATABASE_URL=postgresql://postgres:postgres@localhost:5433/castaminofen_test \
REDIS_URL=redis://localhost:6391 \
RUN_POSTGRES_INTEGRATION=true RUN_REDIS_INTEGRATION=true \
NODE_ENV=test \
JWT_ACCESS_SECRET=integration-access-secret-32-bytes-minimum \
IP_HASH_SECRET=integration-ip-secret-32-bytes-minimum \
WEB_ORIGIN=http://localhost:3000 \
EMAIL_PROVIDER=development \
pnpm --filter @castaminofen/api test
```
