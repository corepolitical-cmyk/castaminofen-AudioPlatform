# API overview

The API is versioned under `/api/v1`. Swagger is available at `/api/docs` and OpenAPI JSON at `/api/openapi.json` when API documentation is enabled.

Controller route groups include:

- `auth`
- `health`
- `catalog`
- `listener`
- `organizations`
- `creator/invitations`
- `users`
- `social`
- `profiles`
- `notifications`
- `messages`
- `groups`
- `admin`

Health endpoints are `/api/v1/health/live` and `/api/v1/health/ready`. The API uses JSON response envelopes and `X-Request-Id`/request-ID middleware.

Authorization is endpoint-specific. Public catalog/health routes are unauthenticated; listener, organization, messaging, notification, creator, and administrator operations require access-token authentication and may require organization/global permissions.
