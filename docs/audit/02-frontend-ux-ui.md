# Frontend and UX/UI

## Route inventory

Observed routes include:

`/[locale]`, `/explore`, `/dashboard`, `/library`, `/library/playlists/[id]`,
`/podcasts/[slug]`, `/episodes/[id]`, `/playlists/[slug]`, `/creators/[handle]`,
`/search`, `/login`, `/register`, `/studio`, `/community`,
`/community/posts/[postId]`, `/community/saved`, `/profiles/[handle]`,
`/groups`, `/groups/[groupId]`, `/messages`, `/messages/[conversationId]`,
`/settings/notifications`, `/admin`, and `/manifest.webmanifest`.

The Next production build rendered the locale static routes successfully.

## Implementation findings

### Visual and design system

- Shared design tokens and semantic UI primitives exist in `packages/ui/src/tokens.css` and `apps/web/src/app/shell.css`.
- The premium shell uses card, glass, border, spacing, and typography tokens consistently enough to feel like a coherent brand.
- Multiple stylesheets (`globals.css`, `shell.css`, `player.css`) and component-local styles create a large CSS surface. Similar component classes are repeated, increasing override and cascade risk.
- The UI includes loading, empty, error, skeleton, focus, and reduced-motion patterns, but coverage is not consistent across every page.

### Responsive behavior

- The main shell has desktop 248px navigation, tablet 76px navigation, and mobile bottom navigation breakpoints in `apps/web/src/app/shell.css`.
- Horizontal overflow is guarded by `html { overflow-x: clip }` and `body { overflow-x: clip }`.
- Carousels and popovers use max-width and overflow rules.
- A full 320/360/375/390/414/430/768/1024/1280/1440/1920 browser pass was **NOT VERIFIED**; no browser executable was available and no screenshots were captured.
- Static CSS alone is insufficient to prove no overflow on real screens, especially for mixed-language content and long podcast titles.

### RTL/LTR

- Locale routing exists in `apps/web/src/i18n/routing.ts` and `apps/web/src/i18n/request.ts`.
- Root layout applies `lang` and `dir` semantics.
- Logical properties (`inset-inline`, `padding-inline`) are used in the shell and player.
- Player seeking explicitly converts pointer position based on `document.documentElement.dir` in `apps/web/src/components/global-player.tsx`.
- Keyboard seeking applies right/left directions identically rather than language-aware `dir` semantics.
- Persian and English translation parity is checked by `verify-foundation.mjs`.
- **RTL/LTR browser screenshots and interaction tests are NOT VERIFIED.**

### Accessibility

Positive:

- Skip link exists in `apps/web/src/app/shell.css`.
- Shared controls have focus-visible outlines.
- Progress slider exposes ARIA min/max/current/value text.
- Reduced-motion rules exist for some components.

Gaps:

- WCAG 2.2 AA audit was not executed.
- No automated axe or Playwright accessibility suite is configured.
- Icon-only controls need systematic accessible-name review.
- Dialog/focus trapping and menu keyboard behavior require browser verification.
- Color contrast has not been measured against the final themed palette.
- Persian fonts and headings need browser/zoom testing.

### Audio player

The player is an implementation, not merely a mock:

- One shared `HTMLAudioElement` and generation guard in `apps/web/src/lib/player-store.ts`.
- Queue, seek, rate, volume, mute, sleep, repeat, shuffle, media session, and progress resume actions.
- Waveform and marker loading in `apps/web/src/components/global-player.tsx`.
- Offline download UI exists but offline downloads are blocked outside production PWA builds.

Not verified:

- Mobile browser background playback and audio interruptions.
- Duplicate event/listener behavior across repeated mounts.
- Safari/Firefox/Chrome Media Session support.
- External audio URL expiration/CORS/network failure behavior.

## Screen-by-screen assessment

| Screen         | What works/static evidence                    | Key concerns                                                                                                                               |
| -------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Homepage       | Locale routes, premium hero, catalog fallback | Live catalog returned 500 first attempt during web startup; subsequent direct API calls worked, so root cause requires repeat verification |
| Search         | Route and API-backed utility exist            | Empty, loading, and no-result browser behavior not verified                                                                                |
| Podcast        | Route, detail API, card components            | Long metadata and external audio status not verified                                                                                       |
| Episode        | Player, comments, reactions, discussions      | Stale audio anchors and seek behavior need browser test                                                                                    |
| Library        | Route and authenticated APIs                  | Sync, pagination, progress, and offline behavior not verified                                                                              |
| Global player  | Persistent shell mount, queue, controls       | PWA/mobile focus, sleep timer, and seek edge cases not browser-tested                                                                      |
| Creator Studio | Organization UI and API                       | First-party upload/editor workflows missing                                                                                                |
| Community      | Feed, posts, comments, saved route            | Infinite loading, duplicate submissions, and moderation UX not browser-tested                                                              |
| Messaging      | Inbox/conversation routes                     | Realtime transport/presence absent or unverified                                                                                           |
| Groups         | Hub/detail routes                             | Invitation and role workflows need browser testing                                                                                         |
| Admin          | Role-aware console route                      | Sensitive action confirmation/audit UX needs browser verification                                                                          |
| Auth           | Locale login/register and form components     | Email-verification/recovery UX is missing                                                                                                  |
| Notifications  | Menu/preferences routes                       | Read state synchronization needs live test                                                                                                 |
| PWA            | Manifest/service worker/offline page          | Offline download only production and external hosts may not support CORS                                                                   |

## UX priorities

1. Add real verified empty/loading/error/retry states to public and private catalog surfaces.
2. Clearly label simulated/partial analytics and avoid ambiguous “sessions/listeners” metrics.
3. Make account and creator setup blockers visible: email verification, media hosting, upload/transcode.
4. Unify card, action, modal, toast, table, and dialog patterns.
5. Complete dialog focus management and keyboard menus.
6. Run all viewport sizes separately in English and Persian.
