# Security overview

Implemented controls include Argon2id password hashing, short-lived bearer access JWTs, hashed rotating refresh tokens, HttpOnly cookies, exact-origin controls, Redis-backed throttling, Helmet, request redaction, and database-backed authorization.

Production startup requires independent secrets and exact HTTPS/configuration constraints implemented in `apps/api/src/main.ts`. The API does not treat role names in browser state as authorization evidence.

Email verification, password reset, and invitation delivery depend on provider configuration. Development mode can expose non-production development behavior; production mode fails closed or reports delivery not configured.

Production requires secret-manager storage, TLS, least-privilege S3 credentials, backups, monitored restore procedures, and deployment-specific reverse-proxy configuration. The repository does not prove those external controls are deployed.
