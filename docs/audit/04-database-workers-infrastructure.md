# Database, Workers, and Infrastructure

## Prisma model analysis

The schema contains identity/RBAC, organization, catalog/feed, listener, social, messaging, groups, notification, moderation, and platform-setting domains.

Positive data-model characteristics:

- Foreign keys, compound uniqueness, enum constraints, soft deletion fields, timestamps, and indexes are broad.
- Refresh tokens store hashes rather than raw tokens.
- Group, post, comment, and notification interactions use compound uniqueness and indexes.
- Migration deployment succeeded from an empty database.

Concerns:

- The schema is large and feature coupling is high. Social, profile, organization, and notification relations span a very wide `User` model.
- Several “deleted” states exist without a documented retention/purge policy.
- Notification outbox, audit, token, and listening history have no visible retention/archival strategy.
- Migration rollback is not provided by Prisma migration SQL; operational rollback requires restore or forward migration.

## Migration analysis

- 16 migration directories were found and applied successfully to fresh PostgreSQL.
- `prisma migrate status` reports up to date.
- Most migrations are additive and do not drop data.
- Migration `20261214204329_public_one/migration.sql` only changes `platform_settings.updatedAt` and is named less clearly than the surrounding phases.
- Migration ordering contains a timestamp gap and names such as `phase6_7`, `phase9_10`, and `phase14_15`; this is understandable historically but harder to operate.
- The migration history has no checksum drift evidence in this audit, and historical compatibility with existing user data was not tested beyond the fresh database.

## Workers

### RSS

`apps/worker/src/rss/feed-processor.ts`:

- Validates HTTP/HTTPS enclosure/feed URLs.
- Uses ETag/Last-Modified, 20 MiB/25-second limits, advisory locks, and 6-hour repeat schedules.
- Idempotently upserts episodes by podcast and GUID.
- Creates private draft placeholders for failed sources.
- Stores external audio URLs only; it does not host or transcode media.

Risks:

- Live external feed execution was not performed.
- Placeholder records and feed failure handling can produce private draft catalog records with incomplete metadata.
- No dead-letter queue UI or feed dashboard is implemented.
- Per-feed failures are persisted, but alerting and stale-feed expiry are not verified.

### Waveform

`apps/worker/src/main.ts` and `apps/worker/src/audio/waveform-processor.ts`:

- Adds a dedicated BullMQ queue and ffmpeg-based waveform processing.
- Uses stable job IDs and retry/backoff.
- Polls for pending waveforms.

Risks:

- ffmpeg is an external runtime dependency and startup fails or requires it.
- Downloaded audio, temp files, timeout, disk usage, and source-expiry behavior need integration tests.
- `removeOnFail: true` for some jobs may discard diagnostics.

### Notifications

- A PostgreSQL-backed outbox and polling worker exist.
- Batch claims use `FOR UPDATE SKIP LOCKED`.
- Retry and dead states are implemented.

Risks:

- No notification-worker service is declared in Docker Compose.
- No metrics or external alerting for `DEAD` rows.
- Poll loop and DB pool settings need load testing.

## Redis

- Redis is used for BullMQ and API throttling.
- IORedis uses unlimited request retries for BullMQ and retry-until-connected semantics may be appropriate.
- Redis outage behavior for API throttling and worker job visibility was not load-tested.
- Redis data persistence is volume-backed locally but production persistence is outside this repository.

## Storage

- Docker Compose provisions MinIO locally.
- Avatar storage includes upload policy, 5 MiB validation, HEAD verification, signed reads, and private objects.
- No media upload/transcode pipeline exists for episodes.
- External RSS media remains hosted by third parties.
- Object lifecycle, retention, multipart upload cleanup, malware scanning, and cross-region durability are missing.

## Docker and production infrastructure

Strengths:

- PostgreSQL 17, Redis 7, and MinIO have health checks.
- Production startup guards require TLS for PostgreSQL/Redis/storage.
- Backup/restore and staging smoke/k6 scripts exist.

Gaps:

- Compose is development-only and has no API/web/worker services.
- Backup scripts require external tools and secrets, and only the scripts—not a real restore—were tested.
- No container security profiles, resource limits, read-only filesystems, or least-privilege runtime in Compose.
- No deployed production topology, log sink, metrics sink, alerting, or incident runbook.
