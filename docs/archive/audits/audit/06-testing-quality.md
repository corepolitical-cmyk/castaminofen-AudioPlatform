# Testing and Quality

## Executed checks

| Command                          | Result    | Notes                                                                      |
| -------------------------------- | --------- | -------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | PASS      | 724 packages, lockfile unchanged                                           |
| `pnpm format:check`              | FAIL      | 265 files reported formatting issues                                       |
| `pnpm lint`                      | FAIL      | `useEffect` unused in `apps/web/src/components/add-to-playlist-button.tsx` |
| `pnpm typecheck`                 | PASS      | 4 application/package tasks succeeded                                      |
| `pnpm test`                      | PASS      | API 66, web 11, worker 8 tests                                             |
| `pnpm build`                     | PASS      | API, worker, web, and shared package tasks succeeded                       |
| Prisma generate                  | PASS      | Generated client for Prisma 7.10.1                                         |
| Prisma validate                  | PASS      | Schema valid                                                               |
| `docker compose up -d`           | PASS      | PostgreSQL, Redis, and MinIO became healthy                                |
| `pnpm db:deploy`                 | PASS      | 16 migrations applied                                                      |
| `pnpm db:status`                 | PASS      | Database schema up to date                                                 |
| Live liveness/catalog            | PASS      | 200 responses                                                              |
| Live registration/login          | PASS      | 201 registration and login response observed                               |
| Static phase verifiers           | Most PASS | Phase 9 11/12 due weak regex; premium audio 2 false-negative/static misses |

## Test inventory

Unit tests exist for:

- Auth service/login, JWT, crypto, permission guard.
- Catalog/listener/playlist, listener ownership, and progress utilities.
- Social privacy/interactions, messaging/chat requests, groups, notifications, admin, and health.
- RSS parsing and notification outbox worker logic.
- Web auth store, player queue/progress, and profile links.

The UI package test script is intentionally a placeholder.

## Weaknesses

1. **Mock-heavy service tests dominate.** Many tests instantiate mocked Prisma objects, reducing proof of SQL and transaction behavior.
2. **No live database integration suite.** Migration deployment was observed, but endpoint/database integration tests were not in the test runner.
3. **No browser/E2E suite.** Routes, viewports, dialogs, player behavior, PWA, and RTL cannot be considered accepted.
4. **No accessibility test suite.** No axe/ARIA/keyboard automation.
5. **Static scripts are not behavioral.** Several checks use file regex and can pass or fail due text shape rather than runtime behavior.
6. **No audio or external RSS live test.** The RSS worker can parse fixtures, but real feed handling was not run.
7. **No queue failure/concurrency integration test.** BullMQ and notification outbox need Redis/Postgres integration.
8. **No load testing result.** k6 script exists but was not installed/executed.
9. **No security test suite.** IDOR, privacy, CSRF, replay, upload, and rate-limit edge cases are not automated.
10. **CI database gap.** The CI workflow installs dependencies and runs tests/build but starts no PostgreSQL, Redis, or MinIO and does not deploy migrations.

## Recommended test strategy

### P0

- PostgreSQL integration in CI using disposable migrations.
- API supertest against real Nest app and database.
- Live auth matrix: registration, refresh, replay, revocation, password change, suspended/deleted users.
- Social/privacy matrices with at least two users and block/follow cases.
- Admin role matrix and report/moderation transactions.
- Migration deploy/status test from clean database.

### P1

- Playwright for English/Persian routes at required viewports.
- Axe, keyboard-only navigation, dialog/focus, and reduced-motion tests.
- HTMLAudioElement mock plus real media fixture for playback state and progress.
- Worker integration with Redis/Postgres and real fixture RSS/XML.
- S3/MinIO signed upload/confirm/HEAD/delete tests.
- PWA/offline cache tests in a production build.

### P2

- k6 smoke/load, queue throughput, database query tracing, and failure-drain tests.
- Dependency vulnerability and secret scanning.
