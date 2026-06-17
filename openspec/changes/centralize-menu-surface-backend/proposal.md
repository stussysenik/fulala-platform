## Why

The headless-kernel vision is **one backend** (`packages/backend`) serving both
surfaces — `fulala.cz` (web-site) and `menu.fulala.cz` (web-menu) — so there is
no second backend to manage. The repoint of web-menu's `VITE_CONVEX_URL` at the
kernel (`127.0.0.1:3210`) already happened (the F1 prod-severing fix), but the
**function contract was never migrated**. The result, confirmed by a live
ground-truth trace on 2026-06-17:

1. **The kernel backend was a zombie.** The `convex dev` supervisor was alive
   but its `convex-local-backend` child had died, so port 3210 refused every
   connection — the menu's WebSocket logged `ws://127.0.0.1:3210/api/.../sync …
   ERR_CONNECTION_REFUSED`. Restarting the stack (`pnpm dev`) fixed *this* layer;
   3210/3211 now serve and both Vite apps are up. (Operational, not a code bug —
   but see Impact for the hardening note.)

2. **The menu renders blank because of a `FunctionPathNotFound` reconnect loop.**
   web-menu subscribes to a rich function surface (`menu.getFullMenu`,
   `settings.getTheme`, `settings.getCustomerInfo`, `settings.getMenuSchedule`,
   `settings.getPageSettings`, `analytics.*`, plus TV/admin functions) that lives
   **only** in the legacy app-local `apps/web-menu/convex/`. The kernel exposes a
   different, smaller, differently-named surface (`menu.listMenu`,
   `menu.listCategories`, `settings.getVatConfig`). In Convex, **any** active
   subscription to a missing path tears down the *entire* sync socket and forces
   a reconnect — so *no* query resolves and the page is stuck on its skeleton
   forever, even for functions that do exist.

This change migrates the **menu-surface function contract** into the kernel so
`menu.fulala.cz` is fully served by `packages/backend`, then re-points web-menu
and retires the app-local `apps/web-menu/convex/` within the repo. This is the
missing half of the centralization the repoint assumed.

> **Already done in the diagnosis session (uncommitted, on `feat/unified-platform`):**
> `menu.getFullMenu`, `settings.getMenuSchedule`, `settings.getPageSettings`
> added to the kernel and verified returning data via `npx convex run`. They are
> necessary but **not sufficient** — the socket still loops on `getTheme` /
> `getCustomerInfo` / `analytics.*`. Tasks below mark these three done.

## What Changes

- **NEW** `menu-surface` capability on the canonical backend: the complete
  read/write contract that `menu.fulala.cz` consumes, ported from
  `apps/web-menu/convex/` and re-homed on the kernel's schema (generic `settings`
  key/value store replaces `siteSettings`; menu reads reuse the kernel's
  `categories` / `menuItems` / `media`).
- **NEW** supporting kernel schema tables required by the surface that have no
  kernel equivalent: `displayAnalytics` + `analyticsAggregates` (analytics),
  `displayLayouts` + `displayVersions` (TV layouts / display-section drafts),
  `themePresets` (theme presets), `eventPackages` / `cateringMenus` /
  `schoolMeals` (events), `menuArchive` (archive stats). Reuse `settings` for all
  key/value config (`theme`, `customer-info`, `menu-schedule`, `page-settings`,
  `ordering-enabled`, `animations-enabled`, `holiday-prefs`).
- **MODIFIED (name alignment)** Kernel menu functions are exposed under the names
  web-menu's generated `api` already references (`getCategories`,
  `getMenuItems`, `getCategoryWithItems`, `generateImageUploadUrl`, …) as the
  canonical names, with the existing `listMenu` / `listCategories` kept as thin
  aliases so web-site is not broken. (See `design.md` for the naming decision.)
- **MODIFIED (apps)** web-menu consumes the unified backend end-to-end; the
  app-local `apps/web-menu/convex/` is retired within the monorepo (live
  deployments untouched). web-menu's own `convex/_generated/api` is regenerated
  against the kernel (or web-menu imports the kernel's generated api directly).
- **MODIFIED (verification)** A new headless contract check (or extension of the
  existing one) asserts the kernel exposes every path in web-menu's subscription
  set, so a missing function fails CI instead of silently looping the socket.

## Capabilities

### New Capabilities
- `menu-surface`: The full `menu.fulala.cz` backend contract — menu reads
  (`getFullMenu`, `getCategories`, `getMenuItems`, `getCategoryWithItems`), menu
  admin CRUD, display config (theme, presets, page settings, customer info,
  schedule, ordering/animations flags, holiday prefs), TV layouts &
  display-section drafts/versions, analytics sessions + reads, exchange rates,
  events, and archive stats — served from the canonical backend and consumed by
  both apps.

## Impact

- **Code**: New/expanded kernel modules: `settings.ts` (+theme/customerInfo/
  presets/flags/holiday + their mutations), `menu.ts` (name-aligned CRUD +
  reads), `analytics.ts`, `layouts.ts`, `displaySections.ts`, `events.ts`,
  `exchangeRates.ts`, `archive.ts`; kernel `schema.ts` gains the supporting
  tables above. `apps/web-menu`: `.env.local` already points at 3210; generated
  api regenerated; app-local `convex/` retired. Contract check extended.
- **Data**: Local/dev Convex only (`anonymous:anonymous-agent` on 3210). No read
  from or write to any production deployment (`cheery-setter-27`). The kernel's
  local deployment is already seeded with menu data (categories + items verified);
  config keys (`theme`, `customer-info`, schedule, page-settings) are absent and
  the ported queries **return safe defaults** when unconfigured, so an un-seeded
  key never breaks render.
- **Operational hardening**: The zombie-supervisor failure (convex dev alive,
  backend child dead, 3210 refused) should be made detectable — a dev healthcheck
  / readiness log so "menu won't load" is diagnosable without a process trace.
- **Dependencies**: None new. `exchangeRates.refreshExchangeRates` may call an
  external FX API in the legacy code — port it behind the same localhost-safe
  guard (no network on cold start) or stub it.
- **Deployment / environments**: Localhost-only, behind the existing hard gate —
  no `vercel deploy`, no `convex deploy`, no prod backup. Owner validates the
  rendered menu in-browser before anything proceeds.
- **Risk**: Bounded by porting *proven* app-local code rather than inventing it.
  Riskiest edits: kernel `schema.ts` additions (additive, no migration of
  existing tables) and the web-menu repoint/retire (could blank web-menu if a
  path is still missing — the extended contract check guards exactly this).
- **Relationship to other changes**: Complements `activate-unified-commerce`
  (which canonicalizes menu *images*, QR, payments, ordering). This change owns
  the **display/config/analytics** half of the menu surface that
  `activate-unified-commerce` does not cover. Where they overlap (menu reads,
  app repoint) they must land consistently — sequence after, or merge the menu
  re-point task with, `activate-unified-commerce`.
