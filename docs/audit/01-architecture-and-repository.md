# Repository and Architecture

## Repository inventory

| Area                       | Purpose                                        | Current state                                 | Main concerns                                                                       |
| -------------------------- | ---------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------- |
| `apps/web`                 | Next.js App Router PWA, bilingual UI           | Implemented broadly; build passes             | 265 formatting failures, one lint failure, limited browser evidence                 |
| `apps/api`                 | NestJS REST API, auth, social, catalog, admin  | Implemented broadly; typecheck/tests pass     | Email flows missing, unit-test-heavy authorization evidence                         |
| `apps/worker`              | RSS ingestion, waveforms, notification outbox  | Implemented with tests; runtime not exercised | Separate worker deployment, ffmpeg, external feeds, queue observability             |
| `apps/api/prisma`          | Prisma schema and migrations                   | 16 migrations apply on fresh PostgreSQL       | Migration history includes out-of-order naming and an opaque `public_one` migration |
| `packages/ui`              | Shared UI primitives/tokens                    | Consumed directly by web                      | Minimal package build/typecheck placeholder                                         |
| `packages/config`          | Shared TypeScript config                       | Present                                       | `@castaminofen/ui` typecheck is a placeholder                                       |
| `docs/`                    | Architecture, API, delivery, setup, operations | Extensive                                     | Historical status conflicts and many report claims lack runtime evidence            |
| `scripts/`                 | Static verifiers, staging smoke, k6, backups   | Broad static coverage                         | Regex/static checks can pass without behavior                                       |
| `.github/workflows/ci.yml` | Install/build/test/lint pipeline               | Dependency-aware static/units                 | No database or live service jobs                                                    |
| `docker-compose.yml`       | Local PostgreSQL/Redis/MinIO                   | Healthy in this audit                         | Development credentials only, no production topology                                |
| `brand-assets/`            | Logos, icons, source tokens                    | Present                                       | No automated asset provenance/licensing step                                        |

## Applications and communication

```text
Next.js Web (locale routing, Zustand, authenticated fetch)
  -> REST /api/v1 -> NestJS API
                     -> Prisma -> PostgreSQL
                     -> Redis -> throttling and BullMQ
                     -> S3/MinIO -> avatars/media
RSS/Notification/Waveform Workers
  -> PostgreSQL + Redis + external RSS/audio hosts
```

The main boundary is a modular monolith: Nest modules own domains and use Prisma directly. This is reasonable for the current scale and avoids unneeded microservices.

## Architectural strengths

- `AppModule` explicitly wires database, auth, organization, catalog, listener, social, messaging, groups, notifications, and admin modules.
- Access and permission guards use database-backed principals and live session state.
- Outbox and queue use `SKIP LOCKED` or job IDs for retry-oriented processing.
- Migration-backed data ownership is explicit and additive.
- Public read APIs and private writes are separated at controller/service level.
- Production environment validation fails startup for insecure database, Redis, and storage settings.

## Architectural weaknesses

1. **Domain logic is distributed across large service classes.** `SocialService`, `ListenerService`, and `AdminService` combine many responsibilities and Prisma access. Impact: maintenance, testing, and authorization consistency degrade as features grow.
2. **No shared API contract package.** DTO types and frontend response assumptions are duplicated. Impact: field drift and runtime shape mismatches.
3. **Direct database access is allowed at all worker/API boundaries.** This is operationally simple but there is no repository/query abstraction. Impact: cross-domain consistency rules can be bypassed.
4. **External audio URLs are first-class content.** The schema stores `audioUrl` but not source entitlement, CDN origin, checksum, transcoded variants, or retention state.
5. **Notification processing is a separate polling worker but is not in Docker Compose or the main worker process.** Impact: production requires undocumented process supervision.
6. **Generated Prisma client is ignored and generated in each build.** This is normal, but CI migration and runtime acceptance need an explicit database lifecycle.
7. **Redis is coupled to both throttling and queues.** Redis unavailability can affect API request admission and job delivery; the limits and degradation behavior are not fully documented.
8. **No central cache strategy.** Next catalog revalidation and API Redis cache are limited or inconsistent; social/feed query plans are not documented.

## Dependency map

- Web -> API via fetch + in-memory auth store.
- API -> PostgreSQL through Prisma/`@prisma/adapter-pg`.
- API -> Redis for throttling.
- Worker -> PostgreSQL with `pg`, Redis/BullMQ, external HTTP, ffmpeg.
- Worker notification process -> PostgreSQL polling.
- API -> S3/MinIO via direct HTTP/policies.
- Shared UI package -> web only.

## Practical recommendations

- Keep the modular monolith until measured throughput or team/process boundaries justify split services.
- Extract service-level domain modules for media, notification, social authorization, and playback analytics.
- Introduce generated or versioned API types once the public contract stabilizes.
- Define a job/worker contract for RSS, waveform, notifications, and future media transcode.
- Add metrics for queue age, failed jobs, database pool saturation, API latency, cache hits, and worker restarts.

## Documentation consistency

The repository has extensive documentation, but historical status text is not consistently reconciled.

| Documentation claim                                 | Source                                      | Actual code / audit evidence                                                                                   | Assessment                                               |
| --------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Production build/typecheck/unit tests pending       | `PROJECT_STATUS.md:83-101`, `README.md:102` | This audit installed dependencies and observed successful typecheck, tests, and build                          | Historical statement, now outdated                       |
| Docker/PostgreSQL/Redis unavailable                 | `PROJECT_STATUS.md:84-90`                   | Docker and local services are available; migrations applied successfully                                       | Historical statement, now outdated                       |
| Email/password reset/invitation incomplete          | `README.md:66`, `PROJECT_STATUS.md:86-87`   | Consistent with source; no provider/endpoints found                                                            | Accurate                                                 |
| RSS stores external URLs and does not rehost        | `README.md:75`, `PROJECT_STATUS.md:78`      | Consistent with `feed-processor.ts:172-195`                                                                    | Accurate                                                 |
| Listening history is checkpoint-based, not sessions | `PROJECT_STATUS.md:123,249`                 | Consistent with player/API implementation                                                                      | Accurate                                                 |
| Phase 16 production-ready                           | `README.md:169-178`, phase release docs     | Production controls exist, but live staging, restore, external scan, k6, and deployed workers are not verified | Documented implementation, runtime acceptance incomplete |
| Phase 9 Creator profile complete                    | `PROJECT_STATUS.md:191-205`                 | Static verifier failed due an overly narrow regex, though profile UI/API code exists                           | Static check issue, implementation not runtime-verified  |

Missing before production:

- A current `CURRENT_STATUS.md` or updated `PROJECT_STATUS.md` that supersedes old authoring environment statements.
- A deployment architecture with production network, worker, CDN, backup, observability, and identity-provider diagrams.
- A single API contract and change policy.
- Media lifecycle and retention documentation.
- Incident response, support, abuse, moderation SLA, and data deletion runbooks.
