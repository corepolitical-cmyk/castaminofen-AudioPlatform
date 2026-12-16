# Production Readiness

## Verdict

**NOT READY.** The application has many production controls but lacks complete runtime evidence, media workflows, account recovery, and deployed operations.

## Readiness areas

| Area              | State        | Evidence / gap                                                                  |
| ----------------- | ------------ | ------------------------------------------------------------------------------- |
| Deployment        | Partial      | Build passes; no production Compose/Helm/Kubernetes or deployment pipeline      |
| Configuration     | Partial      | Environment validation exists; actual secret manager is not in repo             |
| Secrets           | Partial      | `.env` ignored locally; `.env.example` dev-only values; production guard exists |
| Database          | Partial      | 16 migrations apply to fresh DB; restore/rollback evidence missing              |
| Backups           | Partial      | Scripts exist; no executed restore drill in this audit                          |
| Monitoring        | Missing      | Pino and health endpoints exist; no metrics sink/alerting                       |
| Error tracking    | Missing      | No external tracker integration evident                                         |
| Health checks     | Implemented  | Liveness/readiness code; live liveness verified                                 |
| Worker ops        | Partial      | Worker code/tests; no deployment Compose or dashboard                           |
| Security          | Partial      | Strong auth primitives; account/email/media gaps                                |
| Performance       | Not verified | No production benchmarks/load test evidence                                     |
| Reliability       | Partial      | Retries/outbox/locks exist; no failure-drill evidence                           |
| Incident response | Missing      | No incident procedures or escalation matrix                                     |
| CI/CD             | Partial      | CI installs/tests/builds; no live services or deploy/rollback                   |

## Production checklist

- [ ] Use a secret manager for JWT/IP/storage/database/metrics secrets.
- [ ] Use PostgreSQL/Redis TLS and restricted networks.
- [ ] Create private S3 buckets and dedicated least-privilege credentials.
- [ ] Configure CDN/audio delivery and media lifecycle.
- [ ] Add transactional email provider and templates.
- [ ] Deploy migrations separately with pre/post checks and backups.
- [ ] Exercise restore and rollback to a disposable environment.
- [ ] Deploy API, web, RSS, waveform, and notification worker processes with supervision.
- [ ] Add liveness/readiness and queue/database/object-storage metrics.
- [ ] Add error tracking and PII-safe redaction.
- [ ] Add alert rules for dead jobs, feed failures, DB saturation, Redis outage, auth abuse, 5xxs.
- [ ] Complete PWA/browser/RTL/LTR/accessibility acceptance.
- [ ] Complete rate, abuse, privacy, upload, IDOR, and CSRF tests.
- [ ] Document ownership, escalation, incident response, and on-call procedures.
- [ ] Run k6 staging smoke/load tests and capture baseline SLOs.
- [ ] Verify backup encryption and restore drill credentials.

## Rollback strategy

Recommended forward-compatible migrations and immutable app releases:

1. Back up database immediately before deployment.
2. Apply additive migrations first.
3. Deploy API/web compatibility release.
4. Verify health, auth, catalog, and key social/creator flows.
5. Roll forward if incompatible; restore database only with a tested procedure and data-loss assessment.

## Observability minimum

- Structured logs with request IDs and PII redaction.
- API latency/status/endpoint metrics.
- PostgreSQL pool, slow query, and migration status.
- Redis connection and throttling/queue metrics.
- RSS success/304/failed/stale counts.
- Waveform queue age and failures.
- Notification outbox retry/dead counts.
- Object upload/size/error metrics.
