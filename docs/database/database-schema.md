# Database schema

Prisma is the schema authority at `apps/api/prisma/schema.prisma`. PostgreSQL migrations are in `apps/api/prisma/migrations`.

Major model groups:

- Identity: `User`, `UserProfile`, `AccountSession`, `RefreshToken`, verification/reset tokens
- Authorization: global roles, organization memberships, creator roles/permissions, invitations, audit logs
- Catalog: organizations, podcasts, episodes, feeds, categories, tags
- Listener: subscriptions, favorites, progress/history, playlists, recommendations inputs
- Social: follows, blocks, comments/discussions, reactions, reports, social posts, notifications
- Messaging: direct conversations, messages, chat requests
- Groups: community groups, memberships, posts/comments, invitations/moderation

Migration application, deployment, and status commands are in [local development](../setup/local-development.md).
