# Batch 3 Environment and External Verification

## Resend

No valid Resend API credentials were available. Set the following secret-manager values before controlled provider verification:

- `EMAIL_PROVIDER=resend`
- `RESEND_API_KEY=<secret>`
- `EMAIL_FROM_ADDRESS=<verified sender>`
- `EMAIL_PUBLIC_BASE_URL=<HTTPS public web origin>`

Then run the account email unit/provider test under a controlled environment. No real recipient was used in this batch.

The API fails closed in production when `EMAIL_PROVIDER` is not `resend` or `RESEND_API_KEY` is missing.

## Production transport

The existing environment validation requires:

- HTTPS PostgreSQL URL with `sslmode=require`, `verify-ca`, or `verify-full`
- `rediss://` Redis URL
- HTTPS S3 endpoint
- independent 32-byte `JWT_ACCESS_SECRET` and `IP_HASH_SECRET`
- exact HTTPS `WEB_ORIGIN` entries
- metrics token of at least 32 bytes when configured
