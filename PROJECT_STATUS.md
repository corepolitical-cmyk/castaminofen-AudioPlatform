# Castaminofen project status

**Product:** Castaminofen / کستامینوفن  
**Repository state:** pnpm/Turborepo monorepo with implemented API, web, worker, and shared UI/config packages  
**Acceptance status:** repository implementation is not a claim that every external service or deployment has been accepted.

## Implemented areas

- English/Persian Next.js App Router PWA with locale-aware `/en` and `/fa` routes
- Registration, login, refresh, logout, password change/reset hooks, session management, and Argon2id password hashing
- JWT access tokens and opaque hashed refresh tokens with session-family rotation
- Global and organization RBAC, creator organizations, memberships, and invitations
- PostgreSQL/Prisma podcast, episode, category, subscription, favorite, listening, and playlist data
- RSS/Atom ingestion through the BullMQ worker
- Listener dashboard, library, discovery, listening progress, and public/private playlists
- Creator Studio organization-scoped publishing and analytics
- Episode comments, discussions, reactions, follows, profiles, blocking, reports, notifications, social posts, direct messages, and community groups
- Database-backed platform administration, moderation, audit logs, and platform settings
- Redis-backed throttling/cache support, S3-compatible avatar/upload support, and health endpoints
- Waveform generation queue with `ffmpeg`/`ffprobe` processing

## Verification boundary

The workspace is configured for `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`. Runtime and browser acceptance require PostgreSQL, Redis, configured storage, and any external integrations in the test environment. No live deployment or external penetration test should be inferred from source implementation or CI configuration.

## Known incomplete or externally dependent areas

- Transactional email delivery requires provider configuration.
- Audio files remain external enclosure URLs unless a separate self-hosted pipeline is configured.
- Waveform jobs require `ffmpeg`, `ffprobe`, PostgreSQL, Redis, and outbound HTTPS access.
- Production TLS, DNS, secret management, staging infrastructure, monitoring, backup storage, and restore procedures are deployment responsibilities.
- Browser end-to-end acceptance, live RSS ingestion, live S3 behavior, backup restore drills, load testing, and production security review require external runtime evidence.
- Monetization, paid entitlements, and billing-provider checkout are not implemented.

## Current technical references

- [Local development](docs/setup/local-development.md)
- [System architecture](docs/architecture/system-architecture.md)
- [API overview](docs/api/api-overview.md)
- [Database schema](docs/database/database-schema.md)
- [Security overview](docs/security/security-overview.md)
- [Testing guide](docs/testing/testing-guide.md)
- [Deployment guide](docs/deployment/deployment-guide.md)

Historical reports and patch notes are retained under [docs/archive](docs/archive/). They record delivery history and must not supersede this status or the current source of truth.
