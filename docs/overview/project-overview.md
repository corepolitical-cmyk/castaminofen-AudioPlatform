# Project overview

Castaminofen is a bilingual audio platform for listeners, creator organizations, and platform administrators. The implementation is an English/Persian web/PWA monorepo served by a modular NestJS API and a BullMQ worker.

## Main capabilities

- Account registration/login, refreshable sessions, password recovery hooks, and email-verification hooks
- Listener discovery, subscriptions, favorites, listening progress/history, and playlists
- Podcast and episode catalog, RSS/Atom ingestion, and public catalog pages
- Organization-scoped Creator Studio workflows
- Episode comments/discussions, social posts, follows, profiles, blocking, notifications, direct messages, and groups
- Platform administration, moderation, audit logs, and settings

The catalog does not claim full media hosting. Imported RSS episodes retain external enclosure URLs unless an independently deployed media pipeline is configured.
