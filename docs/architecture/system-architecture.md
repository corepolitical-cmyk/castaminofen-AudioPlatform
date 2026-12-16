# System architecture

Castaminofen is a pnpm/Turborepo monorepo with one web application, one API application, one worker application, and shared packages.

```text
Browser/PWA (Next.js)
        |
        | HTTP, cookies, JSON
        v
NestJS API --> PostgreSQL
   |  |
   |  +------> Redis (throttling/cache)
   |
   +---------> S3-compatible storage

BullMQ worker -> Redis -> PostgreSQL
             \-> external RSS/audio origins
```

The API is a modular monolith. Each domain (auth, catalog, listener, organizations, social, messaging, groups, notifications, admin) is implemented as a NestJS module in `apps/api/src`.

The web app uses server and client components under locale-aware routes. The browser calls the API directly from `NEXT_PUBLIC_API_BASE_URL`; server-side catalog helpers can use `API_BASE_URL`.

The worker ingests RSS feeds and processes notification outbox records and audio waveforms. These jobs use Redis queues and PostgreSQL state.
