# Frontend architecture

The Next.js application is in `apps/web/src/app/[locale]`. Supported locale prefixes are `/en` and `/fa`. Locale routing, metadata, messages, and RTL/LTR layout behavior are handled through `next-intl`.

Client state includes an in-memory Zustand auth store, a global player store/queue, and profile/social/listener components. API calls are centralized in `apps/web/src/lib` helpers.

The app includes discovery, listener library/dashboard, podcast and episode pages, playlists, creator studio, social community, profiles, groups, direct messages, notifications, settings, and administrator pages.
