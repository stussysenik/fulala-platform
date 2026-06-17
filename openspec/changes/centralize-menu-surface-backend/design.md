# Design — centralize-menu-surface-backend

## Context

`menu.fulala.cz` (web-menu) and `fulala.cz` (web-site) must share ONE headless
backend (`packages/backend`). The frontend repoint to `127.0.0.1:3210` already
happened; the function contract did not follow. This document records the
decisions that make the port deterministic and low-churn.

## Architecture (current vs target)

```mermaid
flowchart LR
    subgraph Current["Current — broken"]
      WM1[web-menu :5180] -->|api.menu.getFullMenu\napi.settings.getTheme\napi.analytics.*| K1[(kernel :3210\nanonymous-agent)]
      WM1 -.->|"functions live here, UNUSED"| LC[(apps/web-menu/convex\nfull contract)]
      K1 -->|FunctionPathNotFound\nsocket teardown loop| WM1
    end
    subgraph Target["Target — centralized"]
      WM2[web-menu :5180] --> K2[(kernel :3210\nfull menu-surface contract)]
      WS2[web-site :5181] --> K2
      K2 -.->|app-local convex retired| X[ ]
    end
```

## Decision 1 — Reuse the kernel's generic `settings` key/value store

web-menu used a dedicated `siteSettings` table. The kernel already has a generic
`settings` table (`{ key, value, updatedAt }`, index `by_key`) holding
`vat-config`. **Reuse it** for every key/value config rather than adding
`siteSettings`:

| Key | Query | Default when absent |
|-----|-------|---------------------|
| `theme` | `getTheme` | ported `defaultTheme` (ThemeConfig) |
| `customer-info` | `getCustomerInfo` | `null` |
| `menu-schedule` | `getMenuSchedule` ✓ | `null` |
| `page-settings` | `getPageSettings` ✓ | `{}` |
| `ordering-enabled` | `getOrderingEnabled` | (port legacy default) |
| `animations-enabled` | `getAnimationsEnabled` | `true` |
| `holiday-prefs` | `getHolidayPrefs` | (port legacy default) |

**Why:** one config store keeps the kernel honest with the spec ("config read
once"), avoids a redundant table, and the "return safe default when the key is
absent" contract means an un-seeded kernel renders with sensible defaults
instead of erroring.

**Note:** `themePresets` is genuinely relational (many named presets), so it
stays a dedicated table — only single-value config collapses into `settings`.

## Decision 2 — Function names: adopt web-menu's names as canonical, alias the kernel's

The kernel has `menu.listMenu` / `menu.listCategories`; web-menu calls
`menu.getFullMenu` / `menu.getCategories`. The generated `api` is just
path-strings, so the deployment must expose the **exact** names the caller uses.

Chosen: expose `getFullMenu`, `getCategories`, `getMenuItems`,
`getCategoryWithItems`, `generateImageUploadUrl`, etc. as the canonical kernel
functions, and keep `listMenu` / `listCategories` as **thin aliases** (one-line
re-exports) so web-site (which already uses the kernel) is not broken.

**Why this direction (not renaming in web-menu):** web-menu references these
names in ~25 component files and its generated api; renaming there is far more
churn and risk than adding aliases on the kernel. Aliases are cheap and
reversible.

## Decision 3 — Image shape is the kernel's `mediaId → media`, not legacy `imageStorageId`

Legacy web-menu items carried `imageStorageId` directly; the kernel models images
as `menuItems.mediaId → media.storageId`, resolved to a signed `imageUrl` on
read. Ported readers MUST use the kernel shape and emit the field name
`imageUrl` (what `MenuItem.svelte` reads). Do **not** reintroduce
`imageStorageId` into the kernel schema.

## Decision 4 — Convex socket failure mode drives phasing

In Convex, a single active subscription to a missing function path tears down the
**whole** sync socket and triggers an exponential-backoff reconnect — so the menu
stays blank even for functions that exist. Therefore:

- **Phase 1 must be atomic for the home tree.** Every query the home + layout
  tree subscribes to (`getFullMenu`, `getTheme`, `getCustomerInfo`,
  `getMenuSchedule`, `getPageSettings`) plus the `analytics` mutations it fires
  must all exist before the menu renders at all. Landing 3 of 5 leaves it blank.
- The contract check (task 6.4) encodes this as the guard: grep every
  `api.<module>.<fn>` in `apps/web-menu/src`, assert each resolves on the kernel.

## Decision 5 — New schema tables are additive only

The supporting tables (`displayAnalytics`, `analyticsAggregates`,
`displayLayouts`, `displayVersions`, `themePresets`, `eventPackages`,
`cateringMenus`, `schoolMeals`, `menuArchive`) are **new** to the kernel — no
existing table is migrated or reshaped. Port each `defineTable` + its indexes
verbatim from `apps/web-menu/convex/schema.ts`, adjusting only types that
reference kernel ids (e.g. menu/category ids).

## Decision 6 — Orders are NOT duplicated

web-menu's `orders.*` (`addItemToOrder`, `submitOrder`, `updateOrderNotes`,
`updateTableNumber`) overlap with the kernel's canonical `orders.*` and with
`activate-unified-commerce`. Do not port a second order implementation — map
web-menu's callers onto the kernel's order machine (or thin aliases). Sequence
this phase to land consistently with `activate-unified-commerce`.

## Risks & mitigations

| Risk | Mitigation |
|------|-----------|
| A path stays missing after cutover → blank app | Contract check (6.4) fails CI on any unresolved `api.*` path |
| Schema additions break the running local deploy | Additive only; `convex dev` validates on push; localhost + reversible |
| `exchangeRates` hits an external FX API on boot | Port behind a localhost guard or stub with default rates (Phase 4.2) |
| Zombie supervisor recurs (3210 dead, app blank) | Dev readiness check (6.5) makes it self-diagnosing |
| Overlap with `activate-unified-commerce` (menu reads, repoint) | Phase 5/6 explicitly coordinate; menu re-point lands once |
