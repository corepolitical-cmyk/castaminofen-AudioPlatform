# Technology stack

## Applications

| Area      | Technology                                                    | Verified in                |
| --------- | ------------------------------------------------------------- | -------------------------- |
| Web/PWA   | Next.js 16, React 19, TypeScript, Tailwind CSS 4, `next-intl` | `apps/web/package.json`    |
| API       | NestJS 12, Prisma 7, PostgreSQL                               | `apps/api/package.json`    |
| Worker    | BullMQ 5, Redis 7, `fast-xml-parser`, TypeScript              | `apps/worker/package.json` |
| Shared UI | Workspace UI package and CSS design tokens                    | `packages/ui/package.json` |

## Infrastructure

- pnpm 10.32.1 and Turborepo 2.5.8
- PostgreSQL 17 for durable application data
- Redis 7 for BullMQ, caching, throttling, and integration coordination
- S3-compatible object storage; local Docker Compose uses MinIO
- Docker Compose for local PostgreSQL, Redis, and MinIO

## Tooling

- Prettier 3, ESLint 9, TypeScript 5.9
- Vitest 3.2
- GitHub Actions CI
