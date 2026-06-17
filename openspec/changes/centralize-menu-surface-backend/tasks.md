# Tasks — centralize-menu-surface-backend

> Localhost-only. Kernel = `packages/backend` (deployment `anonymous:anonymous-agent`, port 3210).
> Source surface to port FROM = `apps/web-menu/convex/`. Verify each phase in-browser at `http://127.0.0.1:5180`.
> Run `npx convex dev` in `packages/backend` (it hot-pushes); use `npx convex run <module>:<fn>` to verify a function exists and returns data.

## Gap map (web-menu calls → kernel status)
`✓` exists on kernel · `~` exists under a different name · `✗` missing

- menu: `getFullMenu ✓` · `getCategories ✓` · `getMenuItems ✓` · `getCategoryWithItems ✗` · `createMenuItem ✓(menuAdmin)` · `updateMenuItem ✓(menuAdmin)` · `deleteMenuItem ✓(menuAdmin)` · `toggleAvailability ✓(menuAdmin)` · `generateImageUploadUrl ~(media.generateUploadUrl)`
  > Update 2026-06-18: `getCategories`/`getMenuItems` landed on the kernel (fixes the `/order` standard-list socket loop). Menu CRUD landed in the new `menuAdmin` module (with provenance) — see the `menu-items-provenance` change.
- settings: `getMenuSchedule ✓` · `getPageSettings ✓` · `getTheme ✗` · `getCustomerInfo ✗` · `getOrderingEnabled ✗` · `getHolidayPrefs ✗` · `getPresets ✗` · `updateTheme ✗` · `savePreset ✗` · `loadPreset ✗` · `resetTheme ✗` · `setHolidayPref ✗` · `updateMenuSchedule ✗` · `updateOrderingEnabled ✗` · `updatePageSetting ✗`
- analytics: `startSession ✗` · `endSession ✗` · `getSessions ✗` · `getSummary ✗` · `getHourlyDistribution ✗`
- displaySections: `getDraftConfig ✗` · `getPublishedConfig ✗` · `getVersions ✗` · `publish ✗` · `restoreVersion ✗` · `saveDraft ✗`
- layouts: `getActiveLayout ✗` · `getAllLayouts ✗` · `createLayout ✗` · `updateLayout ✗` · `setActiveLayout ✗` · `initializeDefaultLayouts ✗` · `migrateLayoutsToPageType ✗`
- events: `getEventPackages/createEventPackage/updateEventPackage/deleteEventPackage ✗` · `getCateringMenus/create/update/delete ✗` · `getSchoolMeals/create/update/delete ✗`
- exchangeRates: `refreshExchangeRates ✗`
- archive: `getMenuStats ✗`
- orders (web-menu variant): `addItemToOrder ✗` · `submitOrder ~` · `updateOrderNotes ✗` · `updateTableNumber ✗`  ← reconcile with kernel `orders.*` + `activate-unified-commerce`

## Phase 0 — Decisions (see design.md)
- [ ] 0.1 Confirm naming policy: expose kernel functions under the **web-menu names** as canonical; keep `listMenu`/`listCategories` as aliases for web-site. (Alt: rename in web-menu frontend — rejected, more churn.)
- [ ] 0.2 Confirm config storage: reuse kernel generic `settings` key/value table for ALL key/value config (no `siteSettings` table). Keys: `theme`, `customer-info`, `menu-schedule`, `page-settings`, `ordering-enabled`, `animations-enabled`, `holiday-prefs`.
- [ ] 0.3 Confirm web-menu's generated api strategy: regenerate `apps/web-menu/convex/_generated` against the kernel, OR repoint imports to the kernel's generated api. (Generated api is path-string based, so either works once the kernel exposes the names.)

## Phase 1 — Unblock the home menu render (stops the FunctionPathNotFound loop)
- [x] 1.1 `menu.getFullMenu` — active categories, each with items + on-read `imageUrl`. (done, verified)
- [x] 1.2 `settings.getMenuSchedule` — reads `settings['menu-schedule']`, returns `null` when absent. (done, verified)
- [x] 1.3 `settings.getPageSettings` — reads `settings['page-settings']`, returns `{}` when absent. (done, verified)
- [ ] 1.4 `settings.getTheme` — reads `settings['theme']`, returns the ported `defaultTheme` (ThemeConfig) when absent. Port `defaultTheme` + `ThemeConfig` type from web-menu `settings.ts`.
- [ ] 1.5 `settings.getCustomerInfo` — reads `settings['customer-info']`, returns `null` when absent.
- [ ] 1.6 `analytics.startSession` + `analytics.endSession` (mutations) — add `displayAnalytics` table to kernel schema; port both. (Fire-and-forget from `AnalyticsTracker`; a missing path also errors, so they must exist even if minimal.)
- [ ] 1.7 **Verify**: reload `http://127.0.0.1:5180`; console shows **no** `FunctionPathNotFound`; categories (Dumplings, Drinks) + items (Pork Soup Dumplings, Jasmine Tea) render with images. Capture a snapshot.

## Phase 2 — TV + display surfaces
- [ ] 2.1 `displaySections.*`: add `displayVersions` table; port `getDraftConfig`, `getPublishedConfig`, `getVersions`, `saveDraft`, `publish`, `restoreVersion`.
- [ ] 2.2 `layouts.*`: add `displayLayouts` table; port `getActiveLayout`, `getAllLayouts`, `createLayout`, `updateLayout`, `setActiveLayout`, `initializeDefaultLayouts`, `migrateLayoutsToPageType`.
- [ ] 2.3 `settings.getAnimationsEnabled` (used by TV/animation paths) — reads `settings['animations-enabled']`, returns `true` when absent. (+`updateAnimationsEnabled`.)
- [ ] 2.4 **Verify** each TV route renders: `/tv-noodles`, `/tv-dumplings`, `/tv-info`, valentine variants.

## Phase 3 — Admin write surface
- [ ] 3.1 `menu.*` CRUD name-aligned: `getCategories` (alias listCategories), `getMenuItems`, `getCategoryWithItems`, `createMenuItem`, `updateMenuItem`, `deleteMenuItem`, `toggleAvailability`, `generateImageUploadUrl` (alias/delegate to `media.generateUploadUrl`).
- [ ] 3.2 `settings` theme/preset/flags mutations: `updateTheme`, `savePreset`, `getPresets`, `loadPreset`, `resetTheme`, `getHolidayPrefs`, `setHolidayPref`, `resetHolidayPrefs`, `getOrderingEnabled`, `updateOrderingEnabled`, `updateMenuSchedule`, `updatePageSetting`. Add `themePresets` table.
- [ ] 3.3 `events.*`: add `eventPackages` / `cateringMenus` / `schoolMeals` tables; port all CRUD.
- [ ] 3.4 **Verify** admin routes: `/admin/menu`, `/admin/schedule`, `/admin/displays`, `/admin/print`, `/admin/events`.

## Phase 4 — Analytics reads, FX, archive
- [ ] 4.1 `analytics.getSessions`, `getSummary`, `getHourlyDistribution` (+`analyticsAggregates` table, `aggregateDaily` internal mutation, crons if used).
- [ ] 4.2 `exchangeRates.refreshExchangeRates` — port behind a localhost-safe guard (no external network on cold start) or stub with the ported default rates.
- [ ] 4.3 `archive.getMenuStats` — add `menuArchive` table or compute from existing data; port.

## Phase 5 — Orders reconciliation (coordinate with activate-unified-commerce)
- [ ] 5.1 Map web-menu `orders.{addItemToOrder, submitOrder, updateOrderNotes, updateTableNumber}` onto the kernel's canonical `orders.*` (`createOrder`/`addItem`/`submitOrder`/`transitionOrder`). Decide: adapt web-menu callers to kernel names, or add thin aliases. Do NOT duplicate order logic.
- [ ] 5.2 **Verify** the QR order flow on web-menu against the kernel end-to-end.

## Phase 6 — Cutover & retire
- [ ] 6.1 Regenerate `apps/web-menu/convex/_generated` against the kernel (or repoint imports).
- [ ] 6.2 Remove app-local `apps/web-menu/convex/{analytics,archive,displaySections,events,exchangeRates,layouts,menu,orders,settings,sync,seed,crons,schema}.ts` once every caller resolves on the kernel. Keep nothing that re-introduces a second backend.
- [ ] 6.3 Ensure `apps/web-menu` no longer runs its own `convex dev` (it doesn't today; `CONVEX_DEPLOYMENT` is blank — keep it blank/pointed at kernel).
- [ ] 6.4 Extend the headless contract check: assert the kernel exposes **every** path in web-menu's subscription set (grep `api.<m>.<fn>` in `apps/web-menu/src` → assert each exists). A missing path fails CI instead of silently looping the socket.
- [ ] 6.5 Add a dev readiness check: detect "convex dev supervisor alive but backend child dead / 3210 not listening" and log a clear remediation, so this class of outage is self-diagnosing.
- [ ] 6.6 **Final verify**: full in-browser pass of `menu.fulala.cz` (home + TV + admin) on the kernel, zero `FunctionPathNotFound`, owner gate.

## Notes for the executing session
- Kernel menu image field is `imageUrl` (resolved from `media.storageId`) — matches what `MenuItem.svelte` reads. web-menu's legacy items used `imageStorageId`; the kernel uses `mediaId → media`. Port readers to the kernel shape, do not reintroduce `imageStorageId`.
- `getFullMenu` returns items **unfiltered**; the client applies `readyForDisplay()`. Keep that contract.
- Convex socket behavior: one missing subscribed path kills ALL queries on the socket. Phase 1 must land complete (1.4–1.6) before the menu will render at all.
