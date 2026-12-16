# Batch 3.1 Security Report

## SEC-01

- `POST /api/v1/creator/invitations/validate` replaces token-bearing GET validation.
- The public response excludes the invited email.
- Verification and password-reset pages remove `token` from browser history after reading it, preserving the rest of the URL.
- Pino redaction includes password, refresh/access tokens, cookies, authorization, and token query/body fields.

## SEC-02

- Added validated `EMAIL_PUBLIC_BASE_URL` handling in `apps/api/src/common/security/public-base-url.ts`.
- Production requires HTTPS, no credentials, no query/fragment, and an exact hostname origin from `WEB_ORIGIN`.
- Unit coverage: 6 tests passed.

## SEC-03

- Initial audit: high `effect <=3.20.0`, moderate `uuid <11.1.1`.
- Updated BullMQ to `5.81.6` and ioredis to `5.11.1`.
- Added compatibility overrides for `effect 3.22.1` and `semver 7.8.6`; Prisma 7.10.1 and worker tests/build passed with the patched tree.
- Final `pnpm audit --prod`: exit 0, no known vulnerabilities.

## Verification

| Command                                | Working directory | Exit | Result                                             |
| -------------------------------------- | ----------------- | ---: | -------------------------------------------------- |
| `pnpm --filter @castaminofen/api test` | repository root   |    0 | PASS, 104 tests passed including integration flags |
| `pnpm --filter @castaminofen/api lint` | repository root   |    0 | PASS                                               |
| `pnpm audit --prod`                    | repository root   |    0 | PASS                                               |
