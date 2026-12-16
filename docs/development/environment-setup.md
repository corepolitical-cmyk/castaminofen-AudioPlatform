# Environment setup

Start from the repository root:

```bash
cp .env.example .env
pnpm install --frozen-lockfile
pnpm infra:up
```

The API and web configuration read the root `.env` in local development. `.env.example` is the source reference for local names and sample values.

Required local services:

- PostgreSQL at `localhost:5432`
- Redis at `localhost:6390`
- MinIO API at `localhost:9000` and console at `localhost:9001`

Development-only credentials and JWT/IP secrets must be replaced before deployment. Do not commit real credentials.
