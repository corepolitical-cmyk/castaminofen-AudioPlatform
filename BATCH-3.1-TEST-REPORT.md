# Batch 3.1 Test Report

## Local infrastructure

- PostgreSQL: disposable Docker service `postgres:17-alpine`
- Redis: disposable Docker service `redis:7-alpine`
- Database: `castaminofen`
- 17 migrations found and database schema up to date.

## Evidence

| Command                                                                                                                        | Working directory | Exit | Result                                                 |
| ------------------------------------------------------------------------------------------------------------------------------ | ----------------- | ---: | ------------------------------------------------------ |
| `pnpm --filter @castaminofen/api test`                                                                                         | repository root   |    0 | PASS, 102 unit/tests plus integration suite as enabled |
| `DATABASE_URL=... REDIS_URL=... RUN_POSTGRES_INTEGRATION=true RUN_REDIS_INTEGRATION=true pnpm --filter @castaminofen/api test` | repository root   |    0 | PASS, 104 tests, 19 files                              |
| `pnpm --filter @castaminofen/web test`                                                                                         | repository root   |    0 | PASS, 11 tests                                         |
| `pnpm --filter @castaminofen/worker test`                                                                                      | repository root   |    0 | PASS, 8 tests                                          |
| `DATABASE_URL=... pnpm --filter @castaminofen/api db:deploy`                                                                   | repository root   |    0 | PASS, 17 migrations found                              |
| `DATABASE_URL=... pnpm --filter @castaminofen/api db:status`                                                                   | repository root   |    0 | PASS, schema up to date                                |

## Integration coverage

- Real PostgreSQL registration, duplicate rejection, login, invalid password, session persistence, and database cleanup.
- Real Redis recovery integration passed.
- The opt-in suite is explicitly enabled by `RUN_POSTGRES_INTEGRATION=true` and `RUN_REDIS_INTEGRATION=true`.

Exact local command:

```bash
docker compose up -d postgres redis
DATABASE_URL=postgresql://audio:audio_dev_only@localhost:5432/castaminofen pnpm --filter @castaminofen/api db:deploy
DATABASE_URL=postgresql://audio:audio_dev_only@localhost:5432/castaminofen REDIS_URL=redis://localhost:6390 RUN_POSTGRES_INTEGRATION=true RUN_REDIS_INTEGRATION=true pnpm --filter @castaminofen/api test
docker compose down
```
