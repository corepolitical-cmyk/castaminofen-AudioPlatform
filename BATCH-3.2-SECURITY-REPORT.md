# Batch 3.2 Security Report

## Verified by Execution

- Real refresh-token rotation and replay detection passed.
- Real password reset revoked all existing sessions.
- Real password hash changed to Argon2 and the old password rejected.
- Real invitation mismatch and replay controls passed.
- Real RBAC, organization isolation and removed-membership access-loss controls passed.

## Verified by Source Inspection

- `AccessTokenGuard` verifies JWT claims and performs a database-backed active-session check.
- `PermissionsGuard` derives organization membership and permission IDs from persisted RBAC records.
- Password recovery returns identical public success behavior.
- Invitation validation omits invited email.
- Email verification replay now rejects consumed tokens before the already-verified shortcut.

## ioredis Resolution

- API manifest: `ioredis 5.11.1`
- Worker manifest: `ioredis 5.11.1`
- Lockfile resolved only `ioredis@5.11.1`
- `@ioredis/commands`: `1.10.0`
- Rationale: API and worker now use the same compatible Redis client line, eliminating the independent-resolution discrepancy.
- Security advisories: final `pnpm audit --prod` returned exit 0 with no known vulnerabilities.

## Dependency Audit

| Command             | Working directory | Exit | Result                         |
| ------------------- | ----------------- | ---: | ------------------------------ |
| `pnpm audit --prod` | repository root   |    0 | PASS, no known vulnerabilities |

## External Provider

**RESEND DELIVERY: NOT VERIFIED**. No valid provider credentials or verified sender were used.
