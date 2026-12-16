# Batch 3 Security Report

## Status

**PARTIALLY COMPLETE**

The implementation fixes the Batch 2 syntax/typecheck blocker and lifecycle DTO runtime metadata issue. Authentication, refresh rotation, session revocation, lifecycle token handling, public invitation disclosure, security headers, and CI are audited or remediated. Resend delivery, browser end-to-end automation, and some transitive dependency advisories remain not fully verified.

## Repository changes

| File                                                           | Purpose                                                                                        |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `apps/api/src/organizations/organizations.service.ts`          | Restored class structure, public validation no longer exposes invited email, formatting fixed. |
| `apps/api/src/auth/auth.controller.ts`                         | Restored runtime DTO imports required for Nest validation metadata.                            |
| `apps/api/src/organizations/creator-invitations.controller.ts` | Added public invitation rate limiting and explicit DI.                                         |
| `apps/api/src/main.ts`                                         | Enabled Helmet CSP and retained HSTS/no-store/cors controls.                                   |
| `apps/api/src/organizations/organizations.service.spec.ts`     | Added unauthorized invitation and public disclosure tests.                                     |
| `apps/worker/package.json`, `pnpm-lock.yaml`                   | Updated `fast-xml-parser` to 5.12.1 after critical audit finding.                              |
| `apps/web/package.json`, `pnpm-lock.yaml`                      | Updated `zod` to 4.6.7 and `next-intl` to 4.9.2.                                               |
| `.github/workflows/ci.yml`                                     | Added staged static, migration, unit, integration, build, and security jobs.                   |

## Security findings

- **SEC-001 High — Batch 2 lifecycle DTO metadata lost**: DTO imports were type-only, so Nest could emit `Object` metadata and validation could be bypassed. **Remediation:** lifecycle DTO classes remain runtime imports with an explicit lint rationale. **Verification:** real HTTP forgot-password and invalid verification/reset probes; typecheck and lint pass.
- **SEC-002 High — Public invitation validation disclosed the invited email**: The public validation response returned `invitedEmail`. **Remediation:** removed it; public response now contains organization and role only. **Verification:** unit test confirms the property is absent.
- **SEC-003 Medium — Public invitation validation lacked a route-specific limit**: It relied only on the global limit. **Remediation:** added 20 requests/60 seconds throttle. **Verification:** typecheck and lint.
- **SEC-004 High — Batch 2 invitation service syntax was outside the class**: `sendInvitationEmail` and `readPositiveInteger` were invalid top-level declarations. **Remediation:** restored methods inside `OrganizationsService`. **Verification:** API typecheck and build pass.
- **SEC-005 Medium — CSP was explicitly disabled**: `helmet` used `contentSecurityPolicy: false`. **Remediation:** enabled Helmet CSP while preserving the API-only deployment. **Verification:** real API response included CSP headers.
- **SEC-006 High — Worker XML parser critical vulnerability**: `fast-xml-parser` was 5.3.4 and below patched ranges. **Remediation:** updated to 5.12.1. **Verification:** worker tests pass 8/8; follow-up audit no longer reports the critical package advisory.
- **SEC-007 Medium — Direct web dependencies had advisories**: vulnerable `zod` and `next-intl` ranges. **Remediation:** updated to 4.6.7 and 4.9.2. **Verification:** web typecheck, 11 tests, and web build pass.

## Authentication and sessions

Argon2id is preserved. Login uses generic invalid-credential responses and rejects suspended/deleted accounts. Access JWT verification uses HS256 restrictions, issuer, audience, expiration, subject, session ID, and database session status. Refresh tokens are SHA-256 hashed, rotated atomically, reused tokens revoke the family, and password reset/change revoke sessions and refresh tokens. Logout revokes the current family.

## Remaining risks

- Real Resend delivery was not verified; no valid provider credentials were available.
- Browser automation was not run; frontend Batch 2 routes were build/typechecked and unit-tested only.
- `effect` through Prisma config remains high severity below 3.22.1; `uuid` through BullMQ remains moderate below 11.1.1.
- The ready endpoint returned 503 in the real API probe because test object-storage configuration was absent; liveness passed.

## Migration report

All 17 migrations in `apps/api/prisma/migrations` were applied successfully to an isolated PostgreSQL 17 database. Batch 1 migrations add the identity/RBAC and core audio domain foundation; Batch 2 migration `20261216160000_batch2_account_lifecycle` adds three partial unique indexes:

- one active verification token per user
- one active password reset token per user
- one pending invitation per organization and normalized email

The migration is compatible with existing empty or populated tables only if no duplicate rows violate the new partial indexes. Prisma migration folders contain forward SQL but no down migration SQL, so rollback is not automatically reversible. Rolling back requires a reviewed database operation that drops the three indexes and, for mixed-version deployments, restores application compatibility; there is no data rewrite or destructive table drop in the migration itself.
