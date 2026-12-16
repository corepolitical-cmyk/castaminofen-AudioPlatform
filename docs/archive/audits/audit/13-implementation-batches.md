# Implementation Batches

The batches minimize cross-module impact. Each batch can be reviewed independently and rolled forward or back.

## Batch 1 — Quality and cold-start stability

**Goal:** Restore deterministic CI and API startup behavior.

**Tasks:** VAL-001, VAL-002

**Related changes:**

- Redis throttler connection/startup behavior
- Unused lint import
- Repository formatting
- Required CI lint/format gates

**Prerequisites:** Redis and API local services

**Regression tests:**

- Clean install/typecheck/test/build
- Format and lint
- 20 cold API starts
- Redis unavailable, Redis restart, concurrent first requests

**Rollback:**

- Revert Redis startup change independently
- Formatting/lint changes do not affect runtime
- No migration or data migration is required

**Stop condition:** all first-request and restart smoke tests pass before proceeding.

## Batch 2 — Account lifecycle

**Goal:** Make account verification, recovery, and invitations production-capable.

**Tasks:** VAL-003, VAL-004, VAL-005

**Related changes:**

- Auth API and web forms
- Email provider abstraction
- Verification/reset token issuance and consumption
- Invitation delivery

**Prerequisites:** Batch 1; email provider sandbox and secret store

**Regression tests:**

- Valid/expired/reused/invalid verification token
- Password reset replay and session revocation
- Invitation wrong-account, revoke, expire, accept
- Resend throttling

**Rollback:**

- Gate the new provider behind configuration
- Forward-only token schema migrations
- Preserve existing login/register behavior while verification UI is disabled

**Stop condition:** full account lifecycle passes integration and browser tests.

## Batch 3 — Live CI and authorization

**Goal:** Replace static confidence with reproducible behavior.

**Tasks:** VAL-006, VAL-010

**Related changes:**

- CI services
- Migration/API integration runner
- Browser/RTL/viewport suite
- Two-account privacy matrix

**Prerequisites:** Batches 1-2

**Regression tests:**

- Clean migration deployment
- Auth, listener, social, messaging, group, and admin positive/negative paths
- Private profile/follow/block
- Browser viewport/overflow and card-action menus

**Rollback:**

- Keep static checks supplemental
- Disable only the new CI job if infrastructure provisioning fails
- No application runtime rollback should be required for test infrastructure

**Stop condition:** CI provisions disposable dependencies and passes behavior tests.

## Batch 4 — Media pipeline

**Goal:** Replace brittle external audio dependence with controlled hosting.

**Tasks:** VAL-007, VAL-008

**Related changes:**

- Episode upload DTO/API
- Signed object storage
- Worker transcode/job lifecycle
- CDN URL and deletion workflow
- PWA cache behavior

**Prerequisites:** Batch 3; object storage/CDN; worker health

**Regression tests:**

- Valid upload, transcode, publish, playback
- Invalid MIME, oversized, corrupt, quarantined, retry, dead, and deleted media
- Source URL expiry and CORS failure
- Offline PWA cache, quota, network recovery

**Rollback:**

- Preserve external RSS audio fallback behind an explicit feature flag
- Stop new publish jobs
- Retain existing database URLs while failed uploads remain non-published

**Stop condition:** one complete upload→transcode→publish→play→delete lifecycle passes.

## Batch 5 — Operational readiness

**Goal:** Make production outages observable, recoverable, and auditable.

**Tasks:** VAL-011, VAL-012, VAL-013

**Related changes:**

- Worker deployment
- Metrics, logs, tracing, alerts
- Backup/restore drill
- Retention jobs

**Prerequisites:** Batch 4 and a staging topology

**Regression tests:**

- Redis/PostgreSQL restart
- RSS, waveform, notification retry/dead behavior
- 5xx and queue alert delivery
- Encrypted backup/restore timed drill
- Retention/purge with audit preservation

**Rollback:**

- Restore worker process version and queue consumers independently
- Roll monitoring configuration without application rollback
- Database restore must follow a documented data-loss decision, not an automatic script

**Stop condition:** restore and alert drills meet documented RTO/RPO and no dead worker state is silent.

## Batch 6 — UX quality and analytics integrity

**Goal:** Complete premium UX acceptance and accurate product measurement.

**Tasks:** VAL-009, VAL-014

**Related changes:**

- Playwright/axe route matrix
- RTL/LTR keyboard and focus behavior
- Listener/creator analytics labels
- Session/checkpoint/completion definitions

**Prerequisites:** Batch 3

**Regression tests:**

- 320-1920 visual matrix
- Axe and keyboard-only flows
- Dialog/focus/menu/expanded-player behavior
- Analytics reconciliation

**Rollback:**

- UI labels and test configuration can be reverted independently
- Do not remove checkpoint persistence when changing presentation

**Stop condition:** all required routes pass browser/accessibility gates and analytics terminology is unambiguous.

## Suggested implementation order

1. Batch 1
2. Batch 2
3. Batch 3
4. Batch 4
5. Batch 5
6. Batch 6

Batch 6 can begin after Batch 3, but should not replace P0/P1 operational work in product release decisions.
