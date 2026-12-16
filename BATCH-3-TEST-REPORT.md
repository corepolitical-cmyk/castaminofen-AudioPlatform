# Batch 3 Test Report

## Environment

- OS: Linux
- Node: v24.22.2
- pnpm: 10.32.1
- PostgreSQL: Docker `postgres:17-alpine`, isolated DB `castaminofen_batch3_test`
- Redis: Docker `redis:7-alpine`

## Passing evidence

| Command                                                                                                                             | Working directory | Exit | Passed | Failed | Skipped | Infrastructure                             |
| ----------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ---: | -----: | -----: | ------: | ------------------------------------------ |
| `pnpm format:check`                                                                                                                 | repository        |    0 |      - |      0 |       0 | local                                      |
| `pnpm lint`                                                                                                                         | repository        |    0 |      - |      0 |       0 | local                                      |
| `pnpm --filter @castaminofen/api typecheck`                                                                                         | repository        |    0 |      - |      0 |       0 | Prisma generated                           |
| `pnpm --filter @castaminofen/web typecheck`                                                                                         | repository        |    0 |      - |      0 |       0 | local                                      |
| `pnpm --filter @castaminofen/api test`                                                                                              | `apps/api`        |    0 |     94 |      0 |       1 | Redis integration separately enabled       |
| `RUN_REDIS_INTEGRATION=true pnpm exec vitest run --config vitest.config.ts src/common/security/redis-throttler.integration.spec.ts` | `apps/api`        |    0 |      1 |      0 |       0 | real Docker Redis, stop/restart/recovery   |
| `pnpm --filter @castaminofen/web test`                                                                                              | `apps/web`        |    0 |     11 |      0 |       0 | local                                      |
| `pnpm --filter @castaminofen/worker test`                                                                                           | `apps/worker`     |    0 |      8 |      0 |       0 | local                                      |
| `pnpm --filter @castaminofen/api build`                                                                                             | `apps/api`        |    0 |      - |      0 |       0 | local                                      |
| `pnpm --filter @castaminofen/web build`                                                                                             | `apps/web`        |    0 |      - |      0 |       0 | build succeeded with API fallback warnings |

## Real HTTP integration

Using the API build against isolated PostgreSQL and Redis:

- API liveness returned 200.
- Registration returned 200/201 with a real session and CSRF cookie.
- Unknown-email login and invalid-password login both returned generic `UNAUTHORIZED` responses.
- Refresh rotation returned a new access token.
- Unknown-email forgot-password returned the same generic success envelope.
- Invalid verification token returned `NOT_FOUND`.
- Invalid reset request without an Origin header was rejected by trusted-origin validation.
- Security headers, including CSP and cache controls, were present.

## Migration validation

- Prisma schema validation passed.
- Prisma Client generation passed.
- Isolated DB `castaminofen_batch3_test` was created.
- All 17 migrations applied successfully with `prisma migrate deploy`.
- The main local database migration status showed the Batch 2 migration unapplied; it was not applied destructively.

## Not executed or blocked

- Resend provider delivery: blocked by missing credentials.
- Browser RTL/LTR/mobile automation: not executed.
- GitHub Actions workflow: not executed in GitHub.
- Gitleaks workflow action: not executed locally.
- Real external email: BLOCKED / NOT VERIFIED.

## Interruptions

Several combined baseline runs were terminated with SIGTERM and are recorded as interrupted, not pass. Subsequent commands were rerun separately and completed.
