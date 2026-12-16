# Technical Debt

## High-priority debt

1. **Formatting debt:** `pnpm format:check` reports 265 files. This is a repository-wide consistency issue and will keep diffs noisy until formatted.
2. **Lint debt:** `apps/web/src/components/add-to-playlist-button.tsx` imports `useEffect` but does not use it.
3. **Static-verification debt:** many `verify-*` scripts assert source text rather than behavior.
4. **CI/runtime debt:** CI no longer proves migrations or live API/database behavior.
5. **Large domain service debt:** social and listener services contain many responsibilities and direct Prisma queries.
6. **Generated Prisma client debt:** ignored directory requires generate in builds/dev and can hide stale generated state if scripts are bypassed.
7. **CSS duplication debt:** `globals.css`, `shell.css`, `player.css`, and component/local styles contain overlapping presentation rules.
8. **Frontend state debt:** Zustand auth/player stores are module globals; playback preferences and queue behavior need persistence/rehydration tests.
9. **Worker configuration debt:** two worker entry points need Docker/service supervision and explicit deployment contracts.
10. **Documentation debt:** delivery reports and `PROJECT_STATUS.md` mix historical phase status with current implementation, making it unclear what is accepted.

## Code quality observations

- TypeScript typecheck passes, but `no-any` is not a repository-wide control by itself.
- Unit tests are concentrated in services and utilities, with fewer integration/E2E tests.
- Some static scripts have broad regex checks that can create false confidence.
- Worker and API use raw SQL plus Prisma in separate service styles.
- The UI package has minimal implementation scripts and no interaction test runner.

## Fragile patterns

- `useEffect` and global `HTMLAudioElement` lifecycle can rebind across route changes.
- Offline download and cache checks depend on browser support and external host CORS.
- External media URLs are not normalized or re-hosted.
- Notification outbox and RSS processing share direct PostgreSQL pool patterns but separate operational entry points.
- Homepage server catalog fetch uses fallback but hides live API failures in static output.

## Refactoring priorities

1. Remove lint debt and format one coherent phase at a time.
2. Replace static source checks with migration/API/browser test coverage.
3. Extract media, notification, social authorization, and audit domains.
4. Define response/error and API DTO contract types shared between web and API.
5. Consolidate CSS in a token-driven component system and remove redundant overrides.
6. Establish worker deployment/dependency manifests and queue schemas.
7. Add audit log and retention abstractions.
8. Add code owners and review rules for migrations and auth/security changes.
