## ADDED Requirements

### Requirement: The full menu-surface contract is served by the canonical backend
The system SHALL expose every Convex function that `menu.fulala.cz` (web-menu) subscribes to or invokes from the canonical backend (`packages/backend`), so that web-menu runs entirely against the single shared kernel with no app-local backend.

#### Scenario: Every web-menu path resolves on the kernel
- **WHEN** the set of `api.<module>.<fn>` references in `apps/web-menu/src` is enumerated
- **THEN** each referenced path resolves to an exported function on the canonical backend
- **AND** the headless contract check fails if any referenced path is missing

#### Scenario: No second backend for the menu surface
- **WHEN** web-menu is running in local development
- **THEN** it does not start or depend on an app-local `apps/web-menu/convex` deployment
- **AND** its `VITE_CONVEX_URL` / `PUBLIC_CONVEX_URL` point at the canonical backend

### Requirement: A missing subscription path must never silently blank the menu
The system SHALL guarantee that the home menu tree's full subscription set exists on the kernel before release, because a single missing subscribed path tears down the Convex sync socket and prevents all queries from resolving.

#### Scenario: Home menu renders without a socket reconnect loop
- **WHEN** `http://127.0.0.1:5180` is loaded against the kernel
- **THEN** the browser console contains no `FunctionPathNotFound` disconnect/reconnect entries
- **AND** active categories and their available items render (not the loading skeleton)

#### Scenario: Contract check guards the subscription set
- **WHEN** CI runs the headless contract check
- **THEN** it asserts the kernel exposes `menu.getFullMenu`, `settings.getTheme`, `settings.getCustomerInfo`, `settings.getMenuSchedule`, `settings.getPageSettings`, and the `analytics` session mutations
- **AND** a missing path fails the check rather than degrading silently at runtime

### Requirement: Config reads return safe defaults when unconfigured
The system SHALL store single-value menu-surface configuration in the kernel's generic `settings` key/value table and SHALL return a safe default when a key is absent, so an un-seeded deployment renders with sensible defaults instead of erroring.

#### Scenario: Theme defaults when unset
- **WHEN** `settings.getTheme` runs on a deployment with no `theme` key
- **THEN** it returns the canonical default `ThemeConfig`
- **AND** the menu renders with default fonts, colors, and display flags

#### Scenario: Schedule and page settings default when unset
- **WHEN** `settings.getMenuSchedule` runs with no `menu-schedule` key
- **THEN** it returns `null` and the schedule banner is hidden
- **WHEN** `settings.getPageSettings` runs with no `page-settings` key
- **THEN** it returns `{}` and all per-page display flags default to enabled

### Requirement: Menu reads use the canonical media shape
The system SHALL resolve menu item images from the kernel's `media` registry (`menuItems.mediaId → media.storageId`) to an on-read signed `imageUrl`, and SHALL NOT reintroduce the legacy `imageStorageId` field on items.

#### Scenario: getFullMenu returns canonical image URLs
- **WHEN** `menu.getFullMenu` returns an item that has a `mediaId`
- **THEN** the item includes a non-null signed `imageUrl` resolved from the stored blob
- **AND** the item record carries no `imageStorageId` field

#### Scenario: getFullMenu returns items unfiltered for client-side display rules
- **WHEN** `menu.getFullMenu` returns a category's items
- **THEN** all items for the active category are returned regardless of availability
- **AND** the client applies the "ready for display" rule so admin surfaces can read the same data unfiltered

### Requirement: Function names match the consuming app's references
The system SHALL expose kernel menu functions under the names web-menu's generated `api` already references (e.g. `getFullMenu`, `getCategories`, `getMenuItems`, `getCategoryWithItems`, `generateImageUploadUrl`), and MAY retain prior kernel names (`listMenu`, `listCategories`) as aliases for web-site compatibility.

#### Scenario: Both apps resolve their menu reads
- **WHEN** web-menu calls `api.menu.getCategories` and web-site calls `api.menu.listCategories`
- **THEN** both resolve on the kernel and return the active categories
- **AND** neither app is broken by the name alignment

### Requirement: Supporting tables are added additively
The system SHALL add the schema tables required by the ported surface (`displayAnalytics`, `analyticsAggregates`, `displayLayouts`, `displayVersions`, `themePresets`, `eventPackages`, `cateringMenus`, `schoolMeals`, `menuArchive`) without migrating or reshaping any existing kernel table.

#### Scenario: Schema push succeeds without data migration
- **WHEN** the new tables are added and `convex dev` pushes the schema
- **THEN** the push succeeds against the existing local deployment
- **AND** existing `categories`, `menuItems`, `media`, `orders`, and `settings` data is unchanged

### Requirement: Order operations are not duplicated
The system SHALL map web-menu's order operations onto the kernel's canonical `orders` contract rather than porting a second order implementation, coordinating with `activate-unified-commerce`.

#### Scenario: Menu ordering uses the canonical order machine
- **WHEN** web-menu adds an item, submits, or updates an order
- **THEN** the operation routes through the kernel's canonical `orders.*` functions (directly or via thin aliases)
- **AND** no parallel `customerOrders`-style order logic is introduced on the kernel
