# Security Audit

## Scope

Static and limited live local testing were performed. OWASP ASVS/Top 10 concepts were used. No destructive security tests or external attacks were performed.

## Security findings

| ID     | Severity | Finding                                                                                     | Evidence                                                                                                                                                          | Impact                                                                                        | Mitigation                                                                               |
| ------ | -------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| SEC-01 | MEDIUM   | Account recovery and email verification are not operational                                 | `AuthService` reports verification required; no provider implemented; [auth.service.ts](/workspaces/castaminofen-AudioPlatform/apps/api/src/auth/auth.service.ts) | Unverified users cannot complete creator workflows and account recovery can become impossible | Implement provider, signed tokens, expiry, resend throttling, and reset flows            |
| SEC-02 | MEDIUM   | Development `.env` exists locally and Compose uses development-only credentials             | `.env` is ignored by `.gitignore`; `docker-compose.yml` defines development credentials                                                                           | Risk if reused or committed outside the audit environment                                     | Keep secrets in a manager; add secret drift/precommit checks                             |
| SEC-03 | MEDIUM   | Social and public profile authorization needs integration evidence                          | `social.controller.ts` and `social.service.ts` contain privacy/block logic but no live two-account test was completed                                             | Incorrect visibility could expose private posts/activity                                      | Add two-account negative integration tests and privacy matrices                          |
| SEC-04 | MEDIUM   | Conversation/group invitation privacy needs integration evidence                            | Messaging and group services enforce privacy/block/role logic statically                                                                                          | Unauthorized access or enumeration may exist at route boundaries                              | Add live authorization and enumeration tests                                             |
| SEC-05 | MEDIUM   | File upload pipeline has no malware/AV or media revalidation beyond avatar formats          | Avatar flow validates MIME/size and HEAD; episode audio remains external                                                                                          | Malicious or mislabeled files may enter storage                                               | Scan, quarantine, signed URL validation, and content verification                        |
| SEC-06 | MEDIUM   | External RSS URLs create SSRF-adjacent and supply-chain risk                                | RSS registry is static and HTTP redirect is disabled, but external enclosure URLs are stored                                                                      | Compromised feeds can deliver malicious metadata/audio                                        | Restrict feed/proxy allowlists, validate metadata, scan media, isolate worker networking |
| SEC-07 | MEDIUM   | Logging and audit coverage is incomplete for data export/delete and notification operations | Pino redaction exists; audit logs are mutation-oriented                                                                                                           | Sensitive activity may not be attributable                                                    | Add audit categories and immutable retention                                             |
| SEC-08 | LOW      | Swagger is disabled in production by default but may be enabled                             | `main.ts` has `ENABLE_PRODUCTION_API_DOCS`                                                                                                                        | Expanded API discovery in production                                                          | Keep disabled and restrict network access if enabled                                     |
| SEC-09 | LOW      | Production metrics lacks a separate auth policy beyond token                                | `main.ts` validates metrics token length                                                                                                                          | Metrics can leak operational data if token is weak/reused                                     | Dedicated secret, network restriction, scrape allowlist                                  |
| SEC-10 | LOW      | Cookie login origin check lacks CSRF protection for registration                            | Registration sets cookies but asserts exact Origin                                                                                                                | Origin trust depends on proxy/browser behavior                                                | Keep strict Origin and add CSP/CSRF where state-changing cookie auth expands             |

## Positive controls

- Argon2id password hashing.
- 48-byte opaque refresh tokens, hashed at rest.
- Refresh-family replay detection and live session checks.
- HttpOnly refresh cookie and readable CSRF cookie with double-submit comparison.
- Bearer access tokens are short-lived and contain no profile PII.
- Exact Origin allowlist and credentialed CORS.
- Helmet and bounded JSON.
- Sensitive Pino fields are redacted.
- Production startup rejects insecure DB/Redis/S3 configuration.
- Admin and elevated roles are database-backed.

## Exploit scenarios (conceptual)

- **Private social data exposure:** only plausible if a privacy check is bypassed or omitted in a controller/service branch. Server-side paths exist, but no live test proves the complete matrix.
- **Refresh replay:** replay detection should revoke the family, but multi-instance Redis/PostgreSQL transaction behavior needs live concurrency testing.
- **Media abuse:** external URLs can be changed or become untrusted, while avatars use direct private storage. Episode media is not controlled by a platform pipeline.
- **Account takeover:** registration does not verify email and password reset is absent. Once implemented, weak token handling or provider misuse would become a larger risk.

## Production security checklist

- [ ] Production secrets generated and stored in a secret manager.
- [ ] Database and Redis TLS enabled and verified.
- [ ] S3 bucket private and dedicated least-privilege credentials.
- [ ] Email and password reset tokens implemented.
- [ ] External media proxy/CDN and malware controls deployed.
- [ ] CSP finalized rather than relying on current CSP-disabled Helmet setting.
- [ ] CSRF and CORS tested across deployed origins.
- [ ] Security headers and cookie attributes tested at the edge.
- [ ] Dependency scan and supply-chain lockfile scan in CI.
- [ ] Penetration test and privacy abuse matrix completed.
