# Monorepo structure

```text
apps/
  api/       NestJS API and Prisma schema/migrations
  web/       Next.js web/PWA
  worker/    BullMQ RSS, notification, and waveform workers
packages/
  config/    Shared TypeScript configuration
  ui/        Shared UI package and design tokens
scripts/     Repository/static verification and operations scripts
docs/        Current documentation and historical archives
```

Workspace membership is declared in `pnpm-workspace.yaml`; package tasks are orchestrated with `turbo.json`.
