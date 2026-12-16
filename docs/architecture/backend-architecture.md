# Backend architecture

The NestJS API uses controller/service/module organization under `apps/api/src`.

Main modules include auth, catalog, listener, organizations, users, social, messaging, groups, notifications, admin, and health. Global middleware/interceptors provide request IDs and response envelopes. Validation uses DTO class-validator rules and a whitelist/forbid-unknown-fields validation pipe.

Authentication uses bearer access JWTs and HttpOnly refresh cookies. Organization permissions and global administrator roles are resolved from PostgreSQL-backed models; the API guards use those database results rather than trusting browser role claims.

The API reads/writes PostgreSQL through Prisma 7. Redis is used for distributed throttling/cache behavior where configured. S3-compatible storage is used for avatar and cover objects.
