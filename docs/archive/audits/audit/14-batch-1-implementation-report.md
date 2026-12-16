# Batch 1 Implementation Report

## Scope completed

Batch 1 implementation for:

- `VAL-001` — Redis throttler startup race
- `VAL-002` — lint and formatting

Batch 2 and later work was not implemented.

## Root causes

### Redis startup race

`RedisThrottlerStorage` created a lazy IORedis connection but did not connect or validate it before Nest started listening. A first request could reach `eval()` before `ready`, producing `Stream isn't writeable and enableOfflineQueue options is false`.

The startup and runtime lifecycle also lacked:

- An explicit startup connection step.
- A startup timeout.
- A bounded reconnect policy.
- A readiness check that distinguished Redis `false` from Redis `fulfilled`.
- A bootstrap guard preventing traffic before Redis was ready.

### Formatting and lint

No Prettier configuration file existed. The repository relied on Prettier defaults, while source and documentation had accumulated formatting drift. This caused `pnpm format:check` to report 265 files.

The web lint failure was an unused `useEffect` import in `apps/web/src/components/add-to-playlist-button.tsx`.

## Changes made

### Redis lifecycle

Changed `apps/api/src/common/security/redis-throttler.storage.ts` to:

- Add `onModuleInit()` startup connection validation.
- Add `connectForStartup()` with a configurable startup timeout.
- Default startup timeout: `REDIS_STARTUP_TIMEOUT_MS=10000`.
- Default bounded reconnect attempts: `REDIS_MAX_RECONNECT_ATTEMPTS=10`.
- Add bounded IORedis retry backoff.
- Add `ready`, `close`, `end`, `reconnecting`, and `error` lifecycle state.
- Fail startup if Redis is unavailable rather than serving traffic with an unready throttle.
- Reject throttled increments instead of silently bypassing Redis throttling.
- Add graceful `disconnect(false)` shutdown.
- Preserve the existing Lua increment/block script and throttling semantics.

Changed `apps/api/src/main.ts` to retrieve and explicitly wait for `RedisThrottlerStorage` before `app.listen()`.

Changed `apps/api/src/health/health.controller.ts` to treat an explicit Redis `false` ping result as unavailable, not healthy.

Changed `apps/api/src/health/health.controller.spec.ts` to cover false Redis readiness.

Added `apps/api/src/common/security/redis-throttler.storage.spec.ts` with lifecycle tests for:

- Cold startup connection.
- Redis unavailable startup.
- Recovery after initial failure.
- Disconnect/reconnect.
- Concurrent initial connection calls.
- Increment rejection while unavailable.
- Repeated storage instances.

### Formatting and lint

Removed the unused `useEffect` import from `apps/web/src/components/add-to-playlist-button.tsx`.

Applied the repository's existing Prettier defaults across the workspace. No Prettier configuration was added because no existing repository override was present.

Added `pnpm format:check` as a required CI step before lint in `.github/workflows/ci.yml`.

No dependency versions or `pnpm-lock.yaml` were changed.

## Files changed

### Functional changes

- `apps/api/src/common/security/redis-throttler.storage.ts`
- `apps/api/src/common/security/redis-throttler.storage.spec.ts`
- `apps/api/src/health/health.controller.ts`
- `apps/api/src/health/health.controller.spec.ts`
- `apps/api/src/main.ts`
- `apps/web/src/components/add-to-playlist-button.tsx`
- `.github/workflows/ci.yml`

### Repository formatting

Prettier updated 276 tracked files. The full diff includes source, scripts, patch notes, docs, CSS, and configuration files. This was repository-wide formatting consistency rather than application behavior changes.

Generated web output and runtime logs were not added as implementation files.

## Automated test results

| Command             | Result              | Evidence                                             |
| ------------------- | ------------------- | ---------------------------------------------------- |
| `pnpm format:check` | PASS                | `All matched files use Prettier code style!`         |
| `pnpm lint`         | PASS                | ESLint completed with no errors                      |
| `pnpm typecheck`    | PASS on final rerun | 4 successful tasks                                   |
| `pnpm test`         | PASS                | API 74 tests, web 11 tests, worker 8 tests           |
| `pnpm build`        | PASS                | API, worker, web, and shared package tasks succeeded |

### Test details

API tests passed 14 files / 74 tests, including 7 Redis lifecycle tests and 5 health readiness tests.

Web tests passed 4 files / 11 tests.

Worker tests passed 2 files / 8 tests.

### Typecheck note

One intermediate typecheck rerun failed because stale `.next/dev/types` references remained after a previous dev server. The final rerun after `pnpm build` passed all 4 typecheck tasks.

## Redis cold-start verification

### 20 cold-start iterations

The API production output was started and stopped 20 times. Each run checked first liveness, readiness, and public catalog requests.

Result:

- `COLD_START_PASSED=20/20`
- Iterations 1-20: `live=200 ready=200 catalog=200`

### Redis unavailable startup

Redis was stopped and the API was started without Redis.

Result:

- API exited with code `1`.
- No port was listening.
- Startup logged `Redis throttling is unavailable`.
- The Redis startup failure did not allow traffic to be accepted.

### Redis recovery

Redis was restarted and the API started successfully.

Result:

- `live=200`
- `ready=200`
- `catalog=200`

### Disconnect and reconnect

Redis was stopped while the API was running, then restarted.

Result:

- Readiness while Redis was down: not ready / non-ready HTTP response.
- Readiness after Redis restart: `200`.
- The API did not silently bypass Redis throttling.

The Redis-down readiness probe observed a non-ready response body and is reported exactly rather than assuming a more specific status code.

### Concurrent initial requests

After a cold API start, 60 concurrent liveness requests and 60 concurrent catalog requests were issued.

Result:

- Liveness: `60/60` returned `200`.
- Catalog: `60/60` returned `200`.

## Remaining risks

- Runtime Redis reconnect behavior is unit-tested and manually observed, but a long-running multi-instance failover soak test was not performed.
- Startup timeout and reconnect values are configurable but not yet documented as deployment tuning parameters.
- Docker Compose defines Redis health but has no API/Redis orchestration dependency because it contains infrastructure only.
- Production Redis TLS and secret deployment remain outside the scope of Batch 1.
- The repository-wide formatting change should be reviewed as a large diff in review tooling; it changes whitespace only.

## Rollback instructions

To rollback Batch 1:

1. Revert the focused Redis lifecycle changes:
   - `apps/api/src/common/security/redis-throttler.storage.ts`
   - `apps/api/src/common/security/redis-throttler.storage.spec.ts`
   - `apps/api/src/health/health.controller.ts`
   - `apps/api/src/health/health.controller.spec.ts`
   - `apps/api/src/main.ts`
2. Revert the unused-import fix only if intentionally restoring the lint failure is desired.
3. Revert `.github/workflows/ci.yml` format-check enforcement.
4. For formatting rollback, use a scoped diff review rather than reverting unrelated source changes. Prettier changes are whitespace-only and can be reviewed/reverted by file.
5. No database rollback or migration rollback is required.

## Batch 1 status

**COMPLETE.**

The Redis startup race is blocked at startup, Redis availability is enforced for readiness and throttled requests, automated lifecycle coverage is present, formatting is stable, lint passes, and cold-start/recovery probes passed. Batch 2 was not started.
