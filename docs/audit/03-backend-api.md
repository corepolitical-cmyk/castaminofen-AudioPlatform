# Backend and API

## Module inventory

The API app module registers health, auth, users, organizations, catalog, listener, social, messaging, groups, notifications, and admin modules.

## Endpoint and implementation findings

- A global prefix `api/v1`, validation pipe, response envelope, request-ID middleware, Helmet, CORS, Swagger, and throttling are configured in `apps/api/src/main.ts`.
- `ApiExceptionFilter` normalizes errors and `ResponseEnvelopeInterceptor` wraps successful responses.
- Authentication is database-backed: access JWT validation includes live `AccountSession` status in `apps/api/src/common/guards/access-token.guard.ts`.
- Organization membership and permission guards are resolved through the database.
- Admin guards are role- and endpoint-specific in `apps/api/src/admin/admin.controller.ts`.
- Social endpoints apply route-level throttles for writes and re-use the access guard globally.
- Catalog endpoints are public and package into an envelope, as confirmed by live curl.

## Verification

Observed live:

- API liveness: 200.
- Public podcast catalog: 200 and a valid empty result after fresh migration.
- Registration: 201 with an access token and `emailVerificationRequired: true`.
- Login: reached the live API.
- Migration and fresh database bootstrap succeeded.

Not verified:

- Full endpoint authorization matrix with positive/negative integration tests.
- Concurrency, IDOR, transaction rollback, and external feed/upload failure behavior.
- Multi-instance Redis throttling under load.
- Swagger/OpenAPI completeness for every endpoint.

## Business logic issues

1. **Email verification is represented but not delivered or activated.** `AuthService` sets `emailVerificationRequired: true`; no provider and no verification endpoint is implemented. Impact: creator workflows can remain permanently blocked in production.
2. **Password reset tables exist but no reset implementation/provider is present.**
3. **Invitation delivery is not implemented.** The API has raw-token development behavior and otherwise reports not configured.
4. **Account deletion/export and retention automation are incomplete.** Soft deletion exists at the model level, but there is no complete user-facing workflow.
5. **Listening-history semantics are checkpoint-based.** Listener and creator analytics should not be reported as unique listening sessions or downloads.
6. **Admin mutation coverage is stronger than account lifecycle coverage.** There is no complete account data export/deletion workflow and elevated audit scope is limited.

## Validation and error handling

- Global `whitelist`, `forbidNonWhitelisted`, and implicit conversion disabled are strong defaults.
- JSON body limit is 256 KB.
- Error filter and request ID are strong operational primitives.
- Some endpoint limit parameters are converted from raw strings with `Number(...)`; validation is not consistently uniform across controllers.
- Public profile and social queries need live privacy/blocked-user test coverage.

## Authorization risks

No concrete broken authorization was proven in this audit. The architecture strongly indicates server-side enforcement, but there are areas needing integration evidence:

- Private profile/follower-only post visibility.
- Conversation access and chat-request transitions.
- Private groups and invitation tokens.
- Organization invitations and owner escalation.
- Moderator vs platform vs super-admin boundaries.
- Report moderation and social post/comment hiding.

## Performance concerns

- Social and listener services contain large Prisma query trees and must be profiled with SQL logging.
- No query latency/SLOs or load test baseline exist.
- Cursor pagination exists in many social/feed models, but no live dataset has been benchmarked.
- The global throttler uses Redis correctly in code, but its startup and Redis outage behavior needs repeated runtime testing.
