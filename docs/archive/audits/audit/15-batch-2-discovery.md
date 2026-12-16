# Batch 2 Discovery

## Current architecture

- Monorepo: NestJS API, Next.js web app, worker app, and a shared UI package.
- PostgreSQL is accessed through Prisma 7.
- Redis is required for cross-instance throttling and already has no process-local fallback.
- Authentication uses Argon2id passwords, short-lived JOSE access tokens, opaque refresh tokens, and refresh-token families stored in `account_sessions` and `refresh_tokens`.
- Existing API routes use the `/api/v1` global prefix and JSON response envelopes.

## Existing lifecycle data

The Prisma schema already contains:

- `EmailVerificationToken` with SHA-256 token hashes, expiration, consumption, and user cascade deletion.
- `PasswordResetToken` with SHA-256 token hashes, expiration, consumption, and user cascade deletion.
- `CreatorOrganization`, `CreatorMembership`, `CreatorInvitation`, organization roles, and permissions.
- `InvitationStatus` values `PENDING`, `ACCEPTED`, `REVOKED`, and `EXPIRED`.
- `emailVerifiedAt` on `User`.

Existing migrations created these structures, so Batch 2 should extend them rather than replace them.

## Existing API and frontend

- Authentication endpoints are in `AuthController`; registration and login already create sessions.
- Organization and team endpoints are in `OrganizationsController`.
- Invitation creation and acceptance are partially implemented, but invitation delivery, listing, validation, and resend are incomplete.
- Web auth forms and Creator Studio routes already exist under `apps/web/src/app/[locale]`.
- The current frontend has no forgot-password, password-reset, email-verification, or invitation-validation journey.

## Email infrastructure

No reusable production mail provider or mail template service exists. Social notifications use a separate notification outbox and worker, not account email delivery. Batch 2 adds a reusable account-email provider boundary and responsive bilingual templates.

The implementation supports the Resend HTTP API when `EMAIL_PROVIDER=resend` and `RESEND_API_KEY` are configured. Development can use an explicit log-only transport. It is not acceptable to claim production email delivery unless the provider accepts the request.

## Gaps and implementation approach

1. Integrate verification-token creation into registration and expose request/confirm endpoints.
2. Add forgot/reset/validate endpoints with generic public responses and atomic password/session revocation.
3. Complete creator invitation listing, public validation, resend, revoke, and accept flows.
4. Add database partial-unique constraints so one active verification, reset, or pending invitation cannot exist concurrently per scope.
5. Add bilingual frontend pages integrated with existing auth and studio navigation.

## Security policy

- Unverified users can continue to use listener features. Email verification is required for creator organization creation and team invitation/acceptance in production.
- Password reset revokes every refresh token and account session for the user. Access tokens remain stateless and expire according to their existing short TTL; the API invalidates refresh access only through session-aware guards.
- Account-email tokens are opaque, SHA-256 hashed in PostgreSQL, expire server-side, and are consumed atomically.

## Expected database changes

No new lifecycle tables are required. The additive migration adds partial unique indexes to enforce one active record for each scope.

## Dependencies and risks

- Real SMTP delivery is not bundled as a dependency.
- `EMAIL_PUBLIC_BASE_URL` and provider credentials must be configured outside source control.
- Existing access tokens cannot be revoked immediately without changing JWT/session architecture; password reset uses the existing session revocation mechanism.
