# Authentication

Registration and login are under `/api/v1/auth`.

- Passwords use Argon2id.
- Access JWTs are short-lived and held in browser memory.
- Refresh tokens are opaque, hashed in PostgreSQL, and delivered through an HttpOnly cookie.
- Refresh rotation uses a token family and consumes/revokes related tokens on replay.
- Sessions are checked in PostgreSQL for authenticated requests.
- Logout, password change, and session revocation invalidate the relevant session state.

Cookie issuance and refresh operations use exact origin/CSRF controls. See `docs/security/security-overview.md` for production requirements.
