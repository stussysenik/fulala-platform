# Tasks — configure-admin-sidebar

Spec: [`openspec/specs/admin-sidebar/spec.md`](../../specs/admin-sidebar/spec.md)
Design: [`design.md`](design.md) · Proposal: [`proposal.md`](proposal.md)

## Phase 1 — Convex model + API

- [ ] 1.1 Add `sidebarConfig` table to `convex/schema.ts` (singleton, `by_key` index, fields per design)
- [ ] 1.2 Create `convex/lib/sidebarConfig.ts` exporting `SIDEBAR_DEFAULTS` (mirrors the current hardcoded `navGroups` exactly — same labels, hrefs, icons)
- [ ] 1.3 Create `convex/sidebarConfig.ts` with `get` (public read), `save` (`MANAGER_PLUS`, validates hrefs against `SIDEBAR_DEFAULTS`), `reset` (`MANAGER_PLUS`)
- [ ] 1.4 Verify: `convex dev` deploys clean; `convex run 'sidebarConfig:get' '{}'` returns `null` on fresh DB

## Phase 2 — Admin sidebar reads config

- [ ] 2.1 Update `AdminSidebar.svelte`: subscribe to `api.sidebarConfig.get`; build groups from `order` filtered by `hidden`; fall back to `SIDEBAR_DEFAULTS` when null
- [ ] 2.2 Add `Appearance` nav item to Overview group in `SIDEBAR_DEFAULTS` (`href: '/admin/appearance'`, `icon: 'appearance'`) + matching SVG path in the `icons` map
- [ ] 2.3 Verify: sidebar renders default order when no config saved; renders custom order after a config is saved (test via `convex run 'sidebarConfig:save' '...'`)

## Phase 3 — Configuration page

- [ ] 3.1 Create `apps/web-site/src/routes/admin/appearance/+page.svelte` — gated to `MANAGER_PLUS` (redirect otherwise)
- [ ] 3.2 Implement reorder UI: up/down buttons per item and per group; `animate:flip` for motion
- [ ] 3.3 Implement visibility toggle per item
- [ ] 3.4 Implement live preview pane (renders the actual sidebar at reduced scale from the edited state)
- [ ] 3.5 Implement Save / Cancel / Reset (with confirm dialog) footer actions
- [ ] 3.6 Verify all scenarios from the spec: default order, persist across reload, reorder within group, reorder groups, hide/restore, cancel discards, save persists, reset clears, role gating

## Phase 4 — Wire + gate

- [ ] 4.1 Add the `/admin/appearance` route to the admin layout's known routes (if any server-side route list exists)
- [ ] 4.2 Verify role gating: manager can access, waiter is refused
- [ ] 4.3 Verify: `pnpm dev:all` boots clean; sidebar shows defaults; save a custom order; reload persists
- [ ] 4.4 Commit — one line conventional message

## Out of scope

- Per-user sidebar layouts (global config only for now)
- Drag-and-drop (up/down buttons; no new dependency)
- Reordering from the sidebar itself (configuration page only)
