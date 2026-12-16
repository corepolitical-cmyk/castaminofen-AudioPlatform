# Batch 3.1 Remediation Changelog

## Fixed

- SEC-01: creator invitation validation moved from token-in-URL GET to POST body; browser-sensitive token parameters are removed after read; public email disclosure removed; Pino sensitive fields redacted.
- CI-01: API build receives `DATABASE_URL`; worker build/typecheck/lint are independent CI steps.
- TEST-01: opt-in real PostgreSQL HTTP account lifecycle and Redis integration coverage added.
- SEC-02: production public email URL validation added.
- SEC-03: BullMQ, ioredis, and audited transitive packages updated or patched.
- FIX-01: expired invitation state is committed before an expired resend response is returned; Resend delivery now distinguishes permanent and transient failures.

## Verification

- API tests: 104 pass with integrations enabled.
- Web tests: 11 pass.
- Worker tests: 8 pass.
- API, Web, and Worker typechecks pass.
- API and Worker builds pass; Web build pass.
- Dependency audit: no known vulnerabilities.
- PostgreSQL migration status: 17 migrations, up to date.

## External status

- GitHub Actions: NOT VERIFIED.
- Resend provider delivery: NOT VERIFIED (no valid credentials/provider request used).
