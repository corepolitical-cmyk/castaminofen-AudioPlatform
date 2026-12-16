# Product and Feature Completeness

## Status legend

- **Complete and verified:** runtime and implementation evidence.
- **Implemented, not runtime-verified:** code and static evidence, limited or no live acceptance.
- **Partially implemented:** core exists but missing production workflow.
- **UI only:** interface exists; backend is absent or unverified.
- **Backend only:** API/data exists; UI or product workflow is incomplete.
- **Mocked:** sample/fake behavior.
- **Documented only:** product documentation claims feature but code not verified.
- **Broken:** observed behavior fails.
- **Missing:** no implementation evidence.

## Feature matrix

| Area                              | Status                            | Evidence                                    | Missing steps                                       |
| --------------------------------- | --------------------------------- | ------------------------------------------- | --------------------------------------------------- |
| Registration/login                | Implemented, not runtime-verified | Auth code and live registration/login smoke | Email verification, recovery, browser E2E           |
| Access/refresh/session revocation | Implemented, not runtime-verified | `auth.controller.ts`, live guard/type/tests | Live replay/concurrency/multi-instance test         |
| Password change/logout            | Implemented, not runtime-verified | Auth endpoints and unit tests               | Browser E2E and recovery flow                       |
| Password reset                    | Missing                           | Token model exists only                     | Provider, endpoints, UI, expiry, tests              |
| Email verification                | Missing                           | `emailVerifiedAt` and required flag exist   | Provider, signed token, UI, resend, tests           |
| RBAC/organizations                | Implemented, not runtime-verified | Modules, migrations, unit tests             | Live owner/role escalation matrix                   |
| Invitations                       | Partially implemented             | Hashed token, accept/revoke APIs            | Transactional email delivery                        |
| Homepage/discovery                | Partially implemented             | Locale route, catalog and fallback code     | Live catalog seed and browser acceptance            |
| Podcast/episode catalog           | Implemented, not runtime-verified | Prisma/catalog API and live empty catalog   | Seeded live data, search/load benchmark             |
| Subscriptions/favorites           | Implemented, not runtime-verified | Listener API/UI/unit tests                  | Live cross-device persistence tests                 |
| Listening progress/history        | Implemented, not runtime-verified | Player/progress API and tests               | Real audio playback/session verification            |
| Recommendations                   | Implemented, not runtime-verified | Rule-based listener/social services         | Real-quality data, ML not expected yet              |
| Playlists                         | Implemented, not runtime-verified | CRUD/reorder APIs/UI                        | Cross-device and concurrency E2E                    |
| Global player                     | Implemented, not runtime-verified | Shared audio store, shell mount             | Browser/mobile/audio-host edge cases                |
| Queue/sleep/rate/volume           | Implemented, not runtime-verified | Player store/UI tests                       | Browser behavior and stale queue test               |
| Waveform                          | Implemented, not runtime-verified | API, migration, worker                      | ffmpeg and live external media test                 |
| Offline audio                     | Partially implemented             | Service worker/cache/index                  | Production-only and CORS/expiry/storage limitations |
| Creator Studio                    | Implemented, not runtime-verified | Organization UI/API/analytics               | Upload/transcode/editor/scheduler                   |
| Podcast/episode publishing        | Partially implemented             | CRUD/publish APIs/UI                        | First-party media and scheduled publication         |
| Scheduled publication             | Missing                           | No worker scheduler evidence                | Job, timezone, retries, UI                          |
| Creator analytics                 | Partially implemented             | Listening checkpoints, counts               | Unique-session/download/revenue separation          |
| Public/private profiles           | Implemented, not runtime-verified | Social schema/API/UI                        | Live privacy matrix                                 |
| Follow/block                      | Implemented, not runtime-verified | API/UI/tests                                | Concurrency/privacy E2E                             |
| Social posts/feed                 | Implemented, not runtime-verified | Post models/API/UI                          | Live privacy/feed and pagination test               |
| Comments/replies/reactions        | Implemented, not runtime-verified | API/UI/tests                                | Concurrency/spam/browser E2E                        |
| Reporting/moderation              | Implemented, not runtime-verified | Queue/admin endpoints/UI                    | Moderator workflow and audit E2E                    |
| Direct messaging                  | Implemented, not runtime-verified | Models/API/UI/privacy tests                 | Real-time delivery/presence/read repair             |
| Groups                            | Implemented, not runtime-verified | Models/API/UI/tests                         | Live invitations, role, ban and moderation          |
| Notifications                     | Implemented, not runtime-verified | Outbox/worker/menu/preferences              | Deployed worker, push delivery, dedupe at scale     |
| Admin console                     | Implemented, not runtime-verified | Role guards, UI/API/audit                   | Live role/E2E and operational audit                 |
| RSS ingestion                     | Implemented, not runtime-verified | Parser/worker/tests/live migration          | Live feed run and failed-feed operations            |
| Media hosting/transcoding         | Missing                           | External URLs and ffmpeg waveform only      | Upload, transcode, CDN, lifecycle                   |
| PWA install/offline shell         | Implemented, not runtime-verified | Manifest/SW/offline page                    | Browser install/offline/updates test                |
| Monetization                      | Missing by decision               | Documented as deferred                      | Do not implement without future product decision    |
