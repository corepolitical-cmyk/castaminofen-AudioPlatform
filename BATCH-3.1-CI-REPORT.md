# Batch 3.1 CI Report

## Changes

- Build job now sets a PostgreSQL CI-only `DATABASE_URL`.
- Static-quality job now runs independent worker typecheck and lint.
- Build job now runs the worker build.
- Integration job sets `RUN_POSTGRES_INTEGRATION=true`.
- PostgreSQL and Redis service health checks remain explicit.

## Local evidence

| Command                                                                                                         | Working directory | Exit | Result |
| --------------------------------------------------------------------------------------------------------------- | ----------------- | ---: | ------ |
| `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/castaminofen pnpm --filter @castaminofen/api build` | repository root   |    0 | PASS   |
| `pnpm --filter @castaminofen/worker typecheck`                                                                  | repository root   |    0 | PASS   |
| `pnpm --filter @castaminofen/worker lint`                                                                       | repository root   |    0 | PASS   |
| `pnpm --filter @castaminofen/worker build`                                                                      | repository root   |    0 | PASS   |
| `pnpm format:check`                                                                                             | repository root   |    0 | PASS   |

GitHub Actions execution: NOT VERIFIED. The workflow was syntax-reviewed and commands were matched to package scripts, but no hosted run was executed.
