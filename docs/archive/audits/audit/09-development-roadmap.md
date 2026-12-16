# Development Roadmap

## P0 — Critical blockers

### P0-1: Implement email verification and password recovery

- **Problem:** Users cannot verify email or recover accounts; creator access fails closed.
- **Business value:** Account trust and creator onboarding.
- **Technical impact:** Auth service/controller, token tables, email provider, web forms.
- **Dependencies:** secret/config, email provider, transactional templates.
- **Complexity:** L.
- **Risk:** account takeover if tokens/expiry/rate limits are wrong.
- **Acceptance:** signed expiring tokens, resend throttle, reset invalidation, creator transition, negative tests.
- **Order:** first.

### P0-2: Repair lint and formatting gates

- **Problem:** CI quality gate would fail and formatting is inconsistent.
- **Business value:** Maintains implementation velocity and reviewability.
- **Technical impact:** Remove unused import; format source; enforce in CI.
- **Complexity:** S/M.
- **Acceptance:** `format:check`, lint, typecheck pass in CI.
- **Order:** first or alongside P0-1.

### P0-3: Add live database/API/worker/E2E gates

- **Problem:** Unit/build evidence does not prove runtime behavior.
- **Business value:** Prevents deploy-time breakage.
- **Technical impact:** CI services, migration deploy, integration and browser tests.
- **Complexity:** XL.
- **Acceptance:** clean migration to tested endpoints; auth/privacy/admin; PWA/player smoke; worker fixture run.
- **Order:** immediately after P0-2.

### P0-4: Establish production media pipeline

- **Problem:** No controlled podcast uploads/transcode/self-hosting; RSS external URLs are brittle.
- **Business value:** Stable playback and creator value.
- **Technical impact:** signed upload, validation, malware/AV, transcode, storage variants, CDN, deletion.
- **Dependencies:** storage, worker queue, product file limits.
- **Complexity:** XL.
- **Acceptance:** upload→validate→transcode→publish; failed/retry/delete flows; content type/size tests.
- **Order:** after account foundation, but before broad creator release.

## P1 — Required before production

1. Complete privacy/authorization integration tests and moderation abuse controls.
2. Implement backup, encrypted archive, restore drill, and retention automation.
3. Add live monitoring, alerts, queue/dead-letter dashboards, and error tracking.
4. Complete browser RTL/LTR/responsive and WCAG 2.2 AA verification.
5. Implement deploy/rollback runbooks and database migration deployment checks.
6. Replace ambiguous listener analytics with checkpoint/session definitions and consent UI.
7. Complete PWA install/offline update/expiry/storage quota testing.
8. Add real RSS feed staging run and stale-feed alerting.
9. Add dependency, secret, and container/image scans.

## P2 — High-value improvements

1. Introduce shared API types/client contracts.
2. Add profile/account deletion/export workflows.
3. Add scheduled creator publishing and drafts calendar.
4. Improve search architecture only after measuring PostgreSQL search limits.
5. Add CDN/audio delivery and edge caching.
6. Add push notification service and topic delivery.
7. Consolidate CSS/component patterns.
8. Add richer creator analytics and unique-session measurement.
9. Add queue admin tools and feed health dashboards.

## P3 — Long-term improvements

1. Recommendation ranking and personalization after baseline metrics.
2. Realtime messaging/presence transport.
3. Multi-region and read replica scaling only after measured pressure.
4. Service decomposition if team/scale requires operational isolation.
5. Monetization only after a separate product decision.
6. Advanced social ranking, discovery, and creator growth features.

## Suggested phase sequence

1. Quality gates and account recovery.
2. Live integration/E2E and privacy/security baseline.
3. Media ingest/transcode/delivery.
4. Operational readiness and restore drills.
5. Responsive/accessible premium UX acceptance.
6. Creator analytics and scheduling.
7. Scale/performance and advanced social capabilities.
