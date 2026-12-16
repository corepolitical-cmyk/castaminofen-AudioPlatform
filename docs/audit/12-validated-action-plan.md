# Validated Action Plan

## Severity and confidence model

Severity describes user or system impact. Confidence is the second-stage evidence status.

| Severity      | Meaning                                                                       |
| ------------- | ----------------------------------------------------------------------------- |
| CRITICAL      | Unsafe or fundamentally unusable at a data-loss/security/system-failure level |
| HIGH          | Serious production blocker or likely broad-release defect                     |
| MEDIUM        | Material quality, reliability, maintainability, or UX limitation              |
| LOW           | Limited immediate impact                                                      |
| INFORMATIONAL | Evidence or process observation                                               |

The original `AUD-004` media-pipeline finding is downgraded from CRITICAL to HIGH: external audio may be unreliable and block premium media ownership, but it is not evidence of a data-loss or account-security failure.

## Task backlog

### VAL-001 — Close Redis throttler startup race

- **Finding:** AUD-022
- **Status:** CONFIRMED
- **Problem:** Redis-backed throttling can return `Stream isn't writeable` before the lazy Redis connection is established.
- **Evidence:** `apps/api/src/common/security/redis-throttler.storage.ts:22-35`; live restart returned 500 on `/api/v1/health/live`, then passed after readiness.
- **Root cause:** `lazyConnect: true`, `enableOfflineQueue: false`, and no eager startup connection/ping.
- **Severity/Priority:** HIGH / P0
- **Dependencies:** Redis availability contract
- **Affected modules:** API bootstrap, throttler storage, health readiness
- **Implementation:** connect eagerly during module initialization or retry/eager-ping during bootstrap; fail startup when Redis is unavailable rather than serving 500; keep a timeout and explicit degradation policy.
- **Acceptance:** fresh API restart plus first live/ready/catalog request consistently returns 200/200/expected; Redis outage produces readiness failure and no unhandled stream errors.
- **Regression:** repeat 20 cold-starts; Redis stop/start; concurrent first requests.
- **Complexity:** S

### VAL-002 — Repair lint and formatting gates

- **Finding:** AUD-007, AUD-008
- **Status:** CONFIRMED
- **Problem:** Lint fails on an unused import and formatting fails across 265 files.
- **Evidence:** `apps/web/src/components/add-to-playlist-button.tsx:3`; `pnpm lint`; `pnpm format:check`.
- **Severity/Priority:** MEDIUM / P0
- **Dependencies:** Repository formatting policy
- **Implementation:** remove unused import; run Prettier over source coherently; add a format check to the required CI gate.
- **Acceptance:** lint, format:check, typecheck, test, and build pass in a clean install.
- **Regression:** CI smoke on every branch; changed-file format check.
- **Complexity:** S

### VAL-003 — Implement email verification

- **Finding:** AUD-001
- **Status:** CONFIRMED
- **Problem:** Registration returns verification-required but no verification provider, endpoint, resend, or UI exists.
- **Evidence:** `apps/api/src/auth/auth.service.ts:48`; auth controllers/routes; README and `PROJECT_STATUS.md:86`.
- **Severity/Priority:** HIGH / P0
- **Dependencies:** Transactional email provider and secret configuration
- **Implementation:** signed expiring verification tokens, provider delivery, resend throttling, consume endpoint, locale-aware UI, and creator-activation transition.
- **Acceptance:** fresh registration sends/records verification, one-time token activates account, expired/replayed/reused token fails, resend is throttled.
- **Regression:** auth integration and browser tests for valid/invalid/expired/reused/repeated verification.
- **Complexity:** L

### VAL-004 — Implement password reset

- **Finding:** AUD-002
- **Status:** CONFIRMED
- **Problem:** PasswordResetToken model exists but reset endpoints and UI are absent.
- **Severity/Priority:** HIGH / P0
- **Dependencies:** VAL-003 email delivery
- **Implementation:** request/reset/consume endpoints, signed opaque tokens, expiry, single use, session revocation, reset notification, locale UI.
- **Acceptance:** valid reset changes password and revokes other families; invalid/expired/reused/reset-for-suspended-user cases fail.
- **Regression:** auth integration, browser flow, logout/session revocation.
- **Complexity:** L

### VAL-005 — Deliver organization invitations

- **Finding:** AUD-003
- **Status:** CONFIRMED
- **Problem:** Invites report `delivery: not_configured`; production creator teams cannot receive usable invitations.
- **Evidence:** `apps/api/src/organizations/organizations.service.ts:123`.
- **Severity/Priority:** HIGH / P0
- **Dependencies:** VAL-003
- **Implementation:** provider-backed delivery, locale templates, resend/revoke state, accepted-account activation.
- **Acceptance:** invite email contains a valid one-use token; wrong account and expired/revoked/reused attempts fail.
- **Regression:** organization integration tests and browser acceptance.
- **Complexity:** M

### VAL-006 — Add live CI database and browser gates

- **Finding:** AUD-009, AUD-010
- **Status:** CONFIRMED
- **Problem:** CI has no live migration/API/database/browser path and static verifiers can pass or fail based on source text.
- **Evidence:** `.github/workflows/ci.yml`; `scripts/verify-phase9.mjs`; `scripts/verify-premium-audio-experience.mjs`.
- **Severity/Priority:** HIGH / P0
- **Dependencies:** Clean test database and disposable Redis/MinIO
- **Implementation:** start PostgreSQL/Redis/MinIO, deploy migrations, run API integration, Playwright, worker, and MinIO tests; demote regex scripts to supplemental checks.
- **Acceptance:** clean CI run provisions services and passes behavior tests; every migration deploy/status check succeeds.
- **Regression:** PR, main, repeat/cold-start, and migration matrix.
- **Complexity:** XL

### VAL-007 — Implement first-party media pipeline

- **Finding:** AUD-004, AUD-005
- **Status:** CONFIRMED / NEEDS RUNTIME
- **Problem:** Episodes retain external URLs and there is no upload, validation, transcode, CDN, or lifecycle workflow.
- **Evidence:** `apps/api/prisma/schema.prisma:459-467`; `apps/worker/src/rss/feed-processor.ts:172-195`; `apps/worker/src/main.ts`.
- **Severity/Priority:** HIGH / P0
- **Dependencies:** Object storage, worker queue, CDN, product limits
- **Implementation:** signed multipart upload, MIME/content validation, malware scan/quarantine, transcode variants, waveform generation, publication, expiry, retry, deletion, and CDN URL management.
- **Acceptance:** upload to published playable HLS/MP3 variant; invalid/oversized/mislabeled files fail; deletion removes retriable variants; source URL is never blindly trusted.
- **Regression:** upload lifecycle, worker retry/dead-letter, browser playback, and media-host failure fixtures.
- **Complexity:** XL

### VAL-008 — Complete offline PWA acceptance

- **Finding:** AUD-006
- **Status:** PARTIALLY CONFIRMED
- **Problem:** Downloads are blocked outside production and depend on external-host CORS.
- **Evidence:** `apps/web/src/lib/offline-audio.ts:30-59`; `apps/web/public/sw.js:23-71`.
- **Severity/Priority:** MEDIUM / P1
- **Dependencies:** VAL-007 media-host control
- **Implementation:** production PWA install test, cache quota/expiry, external-CORS fallback, and cache invalidation.
- **Acceptance:** installable PWA caches an episode and plays it offline; cache limits, offline failure, and network recovery are user-visible.
- **Regression:** Playwright PWA mode and Chrome device emulation.
- **Complexity:** L

### VAL-009 — Complete responsive, RTL, and accessibility acceptance

- **Finding:** AUD-020
- **Status:** PARTIALLY CONFIRMED
- **Problem:** Browser evidence now exists for home/explore and card menus, but not complete route interactions or WCAG.
- **Evidence:** Playwright results had no document overflow and card menus stayed in viewport in English/Persian.
- **Severity/Priority:** HIGH / P1
- **Dependencies:** Browser test runner
- **Implementation:** Playwright route matrix, 320-1920 screenshot baselines, RTL assertions, axe, keyboard/focus/dialog and zoom tests.
- **Acceptance:** required routes pass overflow, touch-target, keyboard, RTL/LTR, and axe gates.
- **Regression:** CI browser suite on each PR.
- **Complexity:** L

### VAL-010 — Add privacy and authorization integration matrix

- **Finding:** AUD-012
- **Status:** CONFIRMED / PARTIALLY
- **Problem:** Private follow and profile lookup passed/failed safely, but the whole social/messaging/group matrix is unverified.
- **Evidence:** Private follow returned 403; private public profile returned 404; direct-message lookup was hidden.
- **Severity/Priority:** HIGH / P1
- **Dependencies:** Disposable two-account test fixture
- **Implementation:** integration tests for public/private/follow/block/owner/admin cases across profile, posts, comments, messaging, groups, and moderation.
- **Acceptance:** denied users receive no data or stable not-found responses; owner/admin exceptions are explicit and audited.
- **Regression:** positive/negative authorization matrix in CI.
- **Complexity:** L

### VAL-011 — Deploy notification and RSS/waveform worker operations

- **Finding:** AUD-013, AUD-014, AUD-015
- **Status:** PARTIAL / NEEDS RUNTIME
- **Problem:** Worker entry points lack complete deployment, alerting, and live external processing evidence.
- **Evidence:** `apps/worker/src/notifications/main.ts`; `apps/worker/src/main.ts`; Compose omits notification worker.
- **Severity/Priority:** HIGH / P1
- **Dependencies:** Worker topology, ffmpeg image, Redis/PostgreSQL
- **Implementation:** add worker services, health/metrics, dead-job alerts, stale RSS alerts, ffmpeg readiness, graceful shutdown and retry drills.
- **Acceptance:** notification/RSS/waveform jobs run repeatedly, retry, dead-letter, and recover after Redis/PostgreSQL restarts.
- **Regression:** worker integration and failure recovery tests.
- **Complexity:** L

### VAL-012 — Add backup/restore and data retention procedures

- **Finding:** AUD-016, AUD-017
- **Status:** CONFIRMED / NEEDS RUNTIME
- **Problem:** No executed restore or documented retention/purge process exists.
- **Evidence:** `scripts/ops/backup-postgres.sh`, `restore-postgres.sh`, `backup-restore-drill.sh`.
- **Severity/Priority:** HIGH / P1
- **Implementation:** encrypted backup drills, restore RTO/RPO, rollback procedure, and retention/purge matrix for tokens, history, notifications, audit logs, and deleted accounts.
- **Acceptance:** timed restore succeeds from encrypted backup and retention jobs preserve required audit evidence.
- **Regression:** scheduled disposable restore and retention integration tests.
- **Complexity:** L

### VAL-013 — Add observability and alerting

- **Finding:** AUD-018
- **Status:** CONFIRMED
- **Problem:** Structured logs and health endpoints exist, but no production metrics, tracing, error tracker, or alert policy is wired.
- **Evidence:** `apps/api/src/main.ts`; `apps/api/src/health/health.controller.ts`; worker entry points.
- **Severity/Priority:** HIGH / P1
- **Implementation:** metrics/error tracking, log sink, queue/database/worker/object-storage alerts, request/SLO dashboards.
- **Acceptance:** 5xx, Redis outage, dead jobs, stale feeds, DB pool saturation, and object failures create alerts and traces.
- **Regression:** fault-injection and alert delivery drill.
- **Complexity:** L

### VAL-014 — Correct analytics labels and definitions

- **Finding:** AUD-019
- **Status:** CONFIRMED
- **Problem:** ListeningHistory checkpoint aggregation can be presented as a unique session.
- **Evidence:** `apps/web/src/lib/player-store.ts`; listener/dashboard and creator Studio code.
- **Severity/Priority:** MEDIUM / P1
- **Implementation:** define checkpoints, estimated sessions, active minutes, and completed listens; label each in UI/API.
- **Acceptance:** no UI or API claim equates rows/checkpoints to unique sessions or downloads.
- **Regression:** listener/creator analytics reconciliation tests.
- **Complexity:** M
