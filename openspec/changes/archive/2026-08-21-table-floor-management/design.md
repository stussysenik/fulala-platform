## Context

The seating page (`apps/web-menu/src/routes/admin/seating/+page.svelte`) currently renders two views behind a `view: 'qr' | 'plan'` toggle: a print-oriented per-table QR card grid, and the `FloorPlanEditor` canvas (drag/resize/rotate, persists via `tables.updateTable`). Both work. What's missing is the **management view** — a sortable, filterable list of every table grouped by floor with inline actions — which is what "clear 1–25 management, easy per floor, sense of order and hierarchy, and a list view" calls for.

The data model already supports this with no changes:

- `floorPlans` (`schema.ts:473`): `name`, `level` (ordering key), `width`, `height`, `isActive`. Indexes `by_level`, `by_active`.
- `tables` (`schema.ts:488`): `label`, `floorId`, `capacity`, `position {x,y,width,height,rotation?}`, `shape`, `status (available|occupied|reserved|cleaning)`, `activeQrCodeId?`, `isActive`. Indexes `by_floor [floorId,label]`, `by_status`, `by_active`.
- Existing mutations (`convex/tables.ts`): `listFloors`, `listTables`, `createTable`, `updateTable` (patches label/capacity/shape/position), `deleteTable` (refuses if active QR or open session attached — the guard the UI relies on), `setTableStatus` (WAITER_PLUS), `seedSeating`.
- Existing QR APIs: `qrCodes.generateForTable`, `rotate`, `deactivate`, `listActive`.

Roles (`convex/auth.ts`, `staffActions.ts`): `MANAGER_PLUS` (owner/manager) for table/QR CRUD and status; `WAITER_PLUS` (+waiter) for status changes. The server is the authority (`requireRole`); the UI reflects tiers but never enforces them.

## Goals / Non-Goals

**Goals:**
- A list view that shows every table — label, floor, capacity, shape, status (badge), QR state (active version + scans, or none), open-session indicator — sortable and filterable by floor.
- Per-floor hierarchy surfaced explicitly: floors ordered by `level`, each with table count + aggregate status; list sections/group tables by floor.
- Inline table lifecycle actions: create, edit (label/capacity/shape/status), delete, and the existing QR generate/rotate/deactivate — all through existing mutations.
- Keep the QR card grid (print) and floor-plan canvas (visual) intact behind the toggle.
- Trilingual i18n for all new strings.

**Non-Goals:**
- Customizable/role-gated sidebar, per-QR rules, party-size, bill-split, audit logs — captured as follow-ups in proposal.md; each touches a different subsystem.
- New schema, mutations, or indexes — everything exists.
- Replacing the floor-plan editor or QR grid — additive only.
- Drag-and-drop reordering of floors/tables in v1 — floors order by `level`, tables by label; manual reordering is a follow-up.

## Decisions

**D1 — Three views on one toggle: `list | qr | plan`.** The existing `view: 'qr' | 'plan'` becomes `view: 'list' | 'qr' | 'plan'`, defaulting to `list` (the new management default; print/visual remain one click away). Rationale: one page, one source of truth (`tables`/`floors`/`codes` queries), three renderings — no duplicated state. The QR grid and `FloorPlanEditor` are untouched; only the toggle gains a third option and the list view is added.

**D2 — List as a sortable HTML table, grouped by floor.** Columns: Label, Floor, Capacity, Shape, Status (colour badge, reuse `statusBadge`), QR (active version + scan count, or "No QR"), Open session (indicator dot, reuse the existing `session-dot` pattern), Actions. Sort by any column; default sort = floor `level` then label. A floor filter (all | per-floor) sits above the table. Rationale: a table is the right primitive for "clear management + sense of order"; grouping by floor (ordered by `level`) delivers the hierarchy the user asked for. No table library — native `<table>` + runes, the Svelte-showcase law (D16).

**D3 — Reuse `statusBadge` + `session-dot` patterns.** The card grid already defines `statusBadge({status})` (imported from `$lib/ui/variants`) and a pulsing `session-dot` for open sessions. The list reuses both so the two views read as one system, not two. Minimal CSS, no new animation.

**D4 — Inline actions through existing mutations; `MANAGER_PLUS` gates destructive/QR actions.** Create/edit/delete and QR generate/rotate/deactivate require MANAGER_PLUS; `setTableStatus` requires WAITER_PLUS (existing). The UI reflects tiers (buttons hidden/disabled by role) but the server guard (`requireRole`) is the authority — never trust the client. `deleteTable` already refuses if an active QR or open session is attached; the list surfaces that refusal as a toast (the existing `act()` helper).

**D5 — Edit via inline expand, not a modal (v1).** Clicking "Edit" on a row expands an inline panel (label, capacity, shape, status) that patches via `updateTable` on save. Rationale: a modal is heavier and breaks the "glance + act" flow the list is for; inline keeps the user in context. A modal is a follow-up if inline proves cramped on small screens.

**D6 — Extract `TableListView.svelte` if the page would exceed ~100 LOC.** The seating page is already 240 LOC with QR + editor wiring. Adding the list inline would blow past the atomic-batching signal. Decision: extract the list into `apps/web-menu/src/lib/components/admin/TableListView.svelte` (props: floors, tables, codes, open sessions, role; emits intents that the page wires to mutations). The page stays the orchestrator; the component stays the renderer — UI/logic segregation.

**D7 — Floor ordering by `level`, table ordering by label.** `listFloors` sorts by `level` ascending (existing). Tables within a floor sort by label via `localeCompare('cs')` (matches `listTables`). The list reads top-to-bottom as garden → 2nd floor → top floor, matching the real room.

## Risks / Trade-ups

- **[R1] The list duplicates data already on the cards.** Mitigation: both views derive from the same reactive `tables`/`floors`/`codes` queries — no duplicated state, just a second rendering. Deleting/editing in the list updates the cards instantly (shared Convex reactivity).
- **[R2] 28 tables (20+3+5) in one list may need density control.** Mitigation: compact row spacing, horizontal scroll on small screens (`overflow-x-auto`), and the floor filter to narrow scope. Virtualisation is a follow-up if the list ever grows past ~50 rows.
- **[R3] Inline edit may be cramped for shape/rotation.** Mitigation: v1 edits label/capacity/shape/status only (position/rotation stay on the floor-plan canvas, the right tool for spatial edits). Rotation-in-list is a follow-up.
- **[R4] Role-gating in the UI is cosmetic without the sidebar follow-up.** Mitigation: this change reflects roles in the list actions, but the *systematic* "some users can't access some features" gate is the sidebar follow-up — noted, not built here.

## Migration Plan

- No migration: additive views over existing APIs and data.
- Deploy: `vite dev` only (no backend changes). The list reads already-deployed `tables.*`/`qrCodes.*` functions.
- Rollback: removing the `list` option from the toggle reverts to the current two-view page with zero data change.

## Open Questions

- **[Q1] Default view.** Default the toggle to `list` (new management default) vs. keeping `qr` as default (least surprise for existing users). Recommendation: default to `list` — it's the new management cockpit; print/visual are one click away. Confirm in review.
- **[Q2] Create-table UX.** "Add table" opens an inline form (floor pick + label + capacity + shape defaults) vs. reusing the floor-plan editor's add-table. Recommendation: inline form in the list (floor is known; spatial position is set on the canvas). Confirm.
- **[Q3] Where role comes from.** The list needs the current user's role to reflect MANAGER_PLUS/WAITER_PLUS. Confirm role is available in the page via `data.user.role` (the layout already exposes `user.role` in the top bar) vs. a dedicated query.
