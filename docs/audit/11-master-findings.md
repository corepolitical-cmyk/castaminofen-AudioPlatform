# Master Findings Register

| ID | Title | Severity | Category | Affected files | Evidence | User impact | Technical impact | Root cause | Recommended solution | Dependencies | Verification |
|---|---|---|---|---|---|---|---|---|---|---|---|
| AUD-001 | Email verification flow is incomplete | HIGH | Authentication | `apps/api/src/auth/auth.service.ts`; auth DTO/controller; schema token models | Registration returns verification-required; no provider or endpoint | Creator/invitation workflows fail; accounts cannot be proven | Account lifecycle remains unusable for production | Provider intentionally deferred | Implement verification/resend provider and UI | Email provider/secrets | Live 2-account E2E |
| AUD-002 | Password reset flow is missing | HIGH | Authentication | `PasswordResetToken` schema; auth modules | Token model exists; no reset endpoints/UI | Users cannot recover accounts | Support burden/account lockout | Deferred implementation | Implement signed/reset tokens, provider, throttles | Email provider | Auth integration/browser tests |
| AUD-003 | Invitation delivery is missing | HIGH | Creator teams | `organizations.service.ts`; `auth.dto.ts` | API reports delivery not configured | Invitations cannot reliably reach teammates | Creator team adoption blocked | Email not configured | Implement transactional invitation delivery | Email provider | Invite/accept E2E |
| AUD-004 | No first-party media upload/transcode pipeline | HIGH | Media | `apps/worker/src/main.ts`; RSS processor; episode schema | Episode audio URL remains external; only waveform ffmpeg exists | Playback can fail, expire, or depend on third parties | Media control, security, and scale gaps | Scope remains import-only | Signed upload, validation, transcode, storage/CDN, lifecycle | Worker/storage/CDN | End-to-end media fixtures |
| AUD-005 | External RSS audio dependencies | HIGH | Reliability | `apps/worker/src/rss/feed-processor.ts` | Safe HTTP URL but stores source enclosure URL | Episodes disappear when source expires/removes | First-party uptime impossible | RSS-only import decision | Proxy/host media or explicit degraded-source state | Media pipeline | Live feed/media test |
| AUD-006 | Offline downloads are production-only | MEDIUM | PWA | `apps/web/src/lib/offline-audio.ts`; `apps/web/public/sw.js` | Explicitly throws outside production | Offline feature unavailable in development and restricted in production | Cache behavior unverified; external CORS issue | PWA policy | Production PWA tests; host CORS/CACHE; storage quota | Browser/PWA | Browser offline test |
| AUD-007 | Formatting debt | MEDIUM | Quality | Repository-wide | `format:check` reports 265 files | Indirect review speed/consistency | Large noisy diffs | Source formatting drift | Format and add CI enforcement | Prettier config | Format check pass |
| AUD-008 | Lint failure | MEDIUM | Quality | `apps/web/src/components/add-to-playlist-button.tsx` | `useEffect` unused | No direct UI impact | CI fails | Unused import | Remove import and lint gate | None | ESLint pass |
| AUD-009 | CI lacks live databases | HIGH | CI/CD | `.github/workflows/ci.yml` | CI runs static/unit/build only | Code can pass without deployed behavior | Migration/runtime regressions | CI service omission | Add disposable PostgreSQL/Redis/MinIO/E2E jobs | Compose/testcontainers | Live CI acceptance |
| AUD-010 | Static verifiers can pass without behavior | MEDIUM | Testing | `scripts/verify-*` | Several regex/static checks; phase 9 false failure/premium false misses | False confidence | Weak quality gate | Authoring style | Replace key checks with integration/browser assertions | Test infrastructure | E2E matrix |
| AUD-011 | Large social/listener/admin services | MEDIUM | Architecture | `social.service.ts`; `listener.service.ts`; `admin.service.ts` | Multiple domains and direct Prisma queries | Indirect bug/latency risk | Maintenance and authorization drift | Rapid feature growth | Split domain services/repositories | Refactor phase | Service/unit integration |
| AUD-012 | No live privacy matrix | HIGH | Security/privacy | `social.service.ts`; `social.controller.ts`; messaging/groups | Server privacy logic exists but no live negative E2E | Private data can be exposed if branch broken | IDOR/BOLA risk | Missing integration coverage | Two-account live tests and deny-by-default checks | Test DB | Privacy matrix pass |
| AUD-013 | Notification worker deployment gap | HIGH | Workers | `apps/worker/src/notifications/main.ts`; Compose | Separate process exists; Compose omits it | Notifications may stop in production | Lost/delayed notifications | Missing deployment topology | Add worker deployment, health, metrics | Infrastructure | Worker integration/drill |
| AUD-014 | RSS live ingestion unverified | HIGH | Worker | `apps/worker/src/rss/feed-processor.ts` | Unit fixtures pass; no external live run | Catalog can be empty/stale | Feed runtime failure | Network/services unavailable in prior runtime | Staging feed test, alerting, stale-feed policy | Network/monitoring | Live feed/import E2E |
| AUD-015 | Worker media runtime dependency | MEDIUM | Worker | `apps/worker/src/main.ts`; waveform processor | startup asserts ffmpeg | Waveform unavailable or worker fails | Worker startup fragility | External binary dependency | Container ffmpeg, readiness, retry, timeout | Docker image | Integration test |
| AUD-016 | Retention/archival policy missing | MEDIUM | Data | Listening history, audit logs, tokens, notifications | Schema exists; no purge/archival docs/workflows | Data retention/privacy risk | Storage growth/compliance risk | Deferred operations | Add retention matrix/jobs/export/delete | Product/legal | Retention test |
| AUD-017 | Production backup restore not executed | HIGH | Operations | `scripts/ops/*` | Scripts exist; no real restore observed | Data loss on incident | RTO/RPO unknown | No deployed environment | Encrypted backup plus disposable restore drill | age/PostgreSQL | Documented timed restore |
| AUD-018 | Monitoring/error tracking absent | HIGH | Operations | `main.ts`; worker entrypoints | Pino/health only | Outages noticed late | Blind production | No platform integration | Metrics, tracing, alerts, error tracking | Infrastructure | Alert and incident drill |
| AUD-019 | Analytics semantics are ambiguous | MEDIUM | Product | Listener dashboard/studio; listening history | Checkpoints are not unique sessions | Business decisions could be incorrect | Wrong KPIs and trust | Migration documentation clarity | Session definitions, consent, labeled metrics | Analytics model | Metrics reconciliation |
| AUD-020 | Browser/RTL/a11y/viewport evidence absent | HIGH | UX | `apps/web` routes/components/styles | No browser executable available; CSS static only | Layout/accessibility defects reach users | Rework and support risk | Missing browser suite | Playwright, axe, visual/RTL matrix | Browser environment | Required viewport matrix |
| AUD-021 | Actual `.env` is present locally | LOW | Secrets | Root `.env`; `.gitignore` | `.env` exists and is ignored, not tracked | No evidence of repository secret exposure | Accidental reuse risk | Local sample runtime state | Secret manager, precommit, rotation | Dev/production config | Secret scan and tracked-file check |
| AUD-022 | API logs have a transient 500 startup risk | MEDIUM | Reliability | Redis throttle startup; web catalog startup | First web calls logged catalog 500 while infrastructure started; direct calls later worked | Initial homepage appears broken under startup race | Dependency readiness mismatch | No readiness ordering | Startup probes/retry/dependency health gate | Compose/API/web | Restart smoke test |
| AUD-023 | Documentation is historically stale | MEDIUM | Documentation | `PROJECT_STATUS.md:4,83-101,151,204,220,241,272,284,293,303`; release/phase reports | Historical statements say pnpm/Docker/dependency/build checks were unavailable even though this audit observed them available and successful | Operators may under- or over-estimate readiness | Incorrect phase status and acceptance decisions | Multiple delivery phases appended rather than reconciled | Establish a dated current-status source and archival labeling for old reports | Documentation ownership | Review documentation vs current CI/runtime evidence |

## Final coverage matrix

| Audit area | Coverage | Reason |
|---|---|---|
| Repository inventory/configuration | Fully inspected | Root/workspace/package/CI/Docker/scripts and source structure reviewed |
| Documentation | Fully inspected at file inventory level; live claims cross-checked | Historical discrepancies identified; external docs/services not available |
| Architecture | Fully inspected statically | Boundaries and dependencies traced |
| Frontend routes/components/styles | Fully inspected statically and partially browser-inspected | 320-1920 browser screenshots completed for home/explore; selected major routes at 320/390/768/1024/1440 |
| RTL/LTR | Fully browser-inspected for home/explore overflow; interaction parity incomplete | English/Persian directory and route screenshots verified; full screen interaction matrix remains |
| Accessibility | Partially inspected | Focus/ARIA patterns reviewed; automated WCAG and screen-reader testing remain incomplete |
| Product features | Fully statically traced; partially runtime-verfied | Live auth/privacy/listener/social/admin/API and browser login completed; full journeys remain |
| Backend/API | Fully statically traced; partially runtime-tested | Live health/catalog/register/login/logout/privacy/listener/social/admin; remaining authorization matrices incomplete |
| Database/migrations | Fully inspected and migration-deployed locally | Fresh database only; no production history/restore |
| Workers/Redis/storage | Statically inspected; limited runtime | Compose services healthy; workers/feed/MinIO uploads not live |
| Security | Fully statically reviewed; limited runtime | Conceptual OWASP review; no external or destructive testing |
| Testing/quality | Fully executed at available workspace level | Unit/build/typecheck passed or failed exactly as recorded |
| Performance/scalability | Partially inspected | No load test results; architectural risks identified |
| UX/UI | Partially inspected | Server rendering inspected; browser screenshots unavailable |
| Production operations | Partially inspected | Scripts/config reviewed; no deployed environment or restore drill |

## Second-stage validation

### Validation model

- `CONFIRMED`: source evidence and a reproducible runtime result.
- `PARTIALLY CONFIRMED`: source evidence is real, but the complete defect or impact is not runtime-verifiable.
- `NOT REPRODUCED`: implementation/runtime did not reproduce the reported behavior.
- `FALSE POSITIVE`: source and runtime evidence do not support the finding.
- `NEEDS RUNTIME VERIFICATION`: source evidence exists, but external services or production behavior remain unavailable.

### Finding validation

| Finding | Status | Validation result |
|---|---|---|
| AUD-001 | CONFIRMED | Registration returns `emailVerificationRequired: true`; source has token models but no verification/reset provider or delivery flow |
| AUD-002 | CONFIRMED | No reset endpoint/controller/provider exists |
| AUD-003 | CONFIRMED | Organization invitation API reports `delivery: not_configured` outside development |
| AUD-004 | CONFIRMED | Episode schema/worker/store external URLs; no upload/transcode/lifecycle pipeline |
| AUD-005 | NEEDS RUNTIME VERIFICATION | Source stores external enclosure URLs; live third-party feed/media behavior was not benchmarked |
| AUD-006 | PARTIALLY CONFIRMED | Source explicitly blocks downloads outside production PWA; browser PWA installation/download was not tested |
| AUD-007 | CONFIRMED | `pnpm format:check` reported 265 files |
| AUD-008 | CONFIRMED | `useEffect` unused in `apps/web/src/components/add-to-playlist-button.tsx` |
| AUD-009 | CONFIRMED | CI has no live database/Redis/MinIO or migration deployment |
| AUD-010 | CONFIRMED | Static regex verifiers include demonstrable false-negative/false-positive behavior |
| AUD-011 | PARTIALLY CONFIRMED | Large direct-ORM services exist; maintainability impact is architectural risk, not a reproduced defect |
| AUD-012 | CONFIRMED / PARTIALLY | Private profile follow and public profile lookup were denied in live tests; full social/messaging matrix remains incomplete |
| AUD-013 | PARTIALLY CONFIRMED | Notification worker is separate and Docker Compose omits it; deployed-worker behavior was not available |
| AUD-014 | NEEDS RUNTIME VERIFICATION | RSS parser/tests exist; live external feed import was not run |
| AUD-015 | NEEDS RUNTIME VERIFICATION | Worker asserts ffmpeg; ffmpeg availability in a deployed image was not tested |
| AUD-016 | CONFIRMED | No retention, purge, or archival policy/workflow is implemented or documented as a complete process |
| AUD-017 | NEEDS RUNTIME VERIFICATION | Backup scripts exist; no executable encrypted restore drill was performed |
| AUD-018 | CONFIRMED | Pino/health exist, but no error tracker or production metrics/alerting sink is configured |
| AUD-019 | CONFIRMED | Listening history is explicitly treated as checkpoints and 30-minute session aggregation, not audited unique sessions |
| AUD-020 | PARTIALLY CONFIRMED | Browser automation now inspected home/explore in both locales at all requested widths and major routes at selected widths; full a11y/screen-reader/complete route matrix remains unverified |
| AUD-021 | FALSE POSITIVE | `.env` exists locally and is ignored; no tracked secret exposure was found |
| AUD-022 | CONFIRMED | A live restart produced a Redis-throttler 500 on the health route, but subsequent ready/live calls passed after Redis became available |
| AUD-023 | CONFIRMED | Historical status text says dependencies/Docker were unavailable despite current successful dependency and migration checks |

### New findings

- `AUD-024` — **Redis throttler startup race:** `RedisThrottlerStorage` uses `lazyConnect: true` and `enableOfflineQueue: false`, while no constructor/startup ping connects it. On the first request after service start, live Redis-backed throttling can return `Stream isn't writeable`. Observed once after restarting API and Redis. Severity: HIGH. Priority: P0 for deployment stability.
- `AUD-025` — **French? No new locale issue found:** browser requested both locales and found no document-level horizontal overflow in home/explore at the full width matrix or the selected major route matrix. This finding supersedes the prior “previously reported mobile card-action menu overflow” concern.

### Browser and journey evidence

- Chromium was provisioned temporarily outside the repository.
- Home and explore were captured in English and Persian at 320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440, and 1920 pixels.
- Major routes were checked at 320, 390, 768, 1024, and 1440 pixels for each locale.
- No document-level horizontal overflow was reproduced.
- The media card-action menu was tested at 320, 360, 390, 430, 768, and 1024 pixels in both locales. It remained within the viewport in all 12 checks.
- Browser registration/login/logout: login was observed in the browser; account registration/login API and logout/session revocation were observed live.
- Live listener journeys: subscription, favorite, progress persistence, playlist creation/add-item, post/comment creation, and non-admin admin denial passed.
- Private-profile follow was denied and public profile lookup returned not found for the private account.
- Invalid bearer tokens and post-logout bearer tokens returned 401.
