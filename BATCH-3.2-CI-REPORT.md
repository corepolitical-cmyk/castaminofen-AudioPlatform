# Batch 3.2 CI Report

## Workflow Changes

- Integration PostgreSQL service now uses dedicated database `castaminofen_test`.
- Integration job explicitly sets `DATABASE_URL`, `REDIS_URL`, `RUN_REDIS_INTEGRATION`, `RUN_POSTGRES_INTEGRATION`, `NODE_ENV`, test secrets, `WEB_ORIGIN`, and `EMAIL_PROVIDER`.
- Migration job uses a separate `castaminofen` database.
- PostgreSQL and Redis health checks remain explicit.
- Integration tests run only after migration validation.
- API, Web, and Worker unit tests, typechecks, builds, dependency audit and secret scanning remain in the workflow.

## Verified Locally

| Command                                                                | Working directory | Exit | Result            |
| ---------------------------------------------------------------------- | ----------------- | ---: | ----------------- |
| `ruby -e 'require "yaml"; YAML.load_file(".github/workflows/ci.yml")'` | repository root   |    0 | PASS, YAML parsed |
| `pnpm format:check`                                                    | repository root   |    0 | PASS              |
| `pnpm --filter @castaminofen/api lint`                                 | repository root   |    0 | PASS              |
| `pnpm --filter @castaminofen/api typecheck`                            | repository root   |    0 | PASS              |
| `pnpm --filter @castaminofen/web typecheck`                            | repository root   |    0 | PASS              |
| `pnpm --filter @castaminofen/worker typecheck`                         | repository root   |    0 | PASS              |
| `pnpm --filter @castaminofen/worker lint`                              | repository root   |    0 | PASS              |

## GitHub Actions

GitHub CLI authentication was available, but no authorized push or hosted workflow run was performed.

**GitHub Actions execution: NOT VERIFIED**
