# Batch 3 CI Report

## Workflow

`.github/workflows/ci.yml`

## Implemented stages

1. Dependencies and static quality: frozen pnpm install, Prisma validate/generate, format, lint, API/Web typechecks.
2. Database migration validation: isolated PostgreSQL 17 service and `prisma migrate deploy/status`.
3. Unit tests: API, Web, and Worker.
4. Integration: PostgreSQL 17 and Redis 7 services, real Redis test enabled with `RUN_REDIS_INTEGRATION=true`.
5. Build: API and Web production builds.
6. Security: production dependency audit and Gitleaks secret scan.

## Reliability controls

- Frozen lockfile installation.
- Pinned pnpm 10.32.1 and Node 22.16.0.
- Staged dependencies prevent build/integration jobs from bypassing earlier failures.
- PostgreSQL and Redis use health checks and isolated ports.
- External Resend delivery is not a CI dependency.
- Gitleaks is a required step; it is not locally executed in this workspace.

## Known limitations

- GitHub Actions execution was not run locally; workflow correctness is source-validated but not CI-host-verified.
- The migration job and integration job use separate PostgreSQL service containers.
- Gitleaks may require repository/GitHub token behavior based on the action environment.
