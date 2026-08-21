## Why

The dine-in QR loop now works end-to-end (scan → token → table bind → order), proven this session. But the surface a waiter/manager actually manages the room from — the seating page — is still a print-oriented QR card grid plus a floor-plan canvas. There is no **list view**, no clear per-floor hierarchy, and no single screen that answers "what is every table's state right now, floor by floor." The user asked for "clear 1–25 management, easy per floor, a sense of order and hierarchy" plus a list view — i.e. a real table-management cockpit, not just a print sheet.

The floor-plan editor (`FloorPlanEditor.svelte`) already exists and is mounted behind a toggle; the data model already has floors (ordered by `level`), tables (`position/shape/capacity/status`, `floorId`), and full CRUD via existing `tables.*` mutations. What's missing is the **management layer**: a list view with per-floor grouping, inline status/QR actions, and the ability to create/reorder/delete tables from one place. That is this change.

This change is scoped to table/floor management only. The user also named — in the same conversation — a customizable/role-gated left sidebar, per-QR rules, party-size ("how many people are eating"), bill-split, and proper logs. Those are **not** in this spec; they are captured as follow-ups below so they are not lost, but they touch different subsystems (the order/session schema, the admin shell, the audit layer) and each deserves its own spec and its own proof. Building them together with table management would blow past the atomic-batching target and ship none of them proven.

## What Changes

**Add a table-management cockpit to the seating page** — a list view with per-floor hierarchy, alongside the existing QR card grid (print) and floor-plan canvas (visual). Three views, one toggle:

1. **List view** (new): a sortable table of every table — label, floor, capacity, shape, status (colour badge), QR state (active version / none / scans), open-session indicator, and inline actions (generate/rotate/deactivate QR, set status, edit, delete). A floor filter narrows to one floor; an "all floors" default shows the whole room in floor order. This is the "clear management + sense of order" the user asked for.
2. **QR card grid** (existing, preserved): the printable per-table QR cards — kept intact behind the toggle for the print workflow.
3. **Floor-plan canvas** (existing, preserved): `FloorPlanEditor` drag/resize/rotate — kept behind the toggle.

**Floor hierarchy** is surfaced explicitly: floors ordered by `level` (garden → 2nd → top), each with a table count and aggregate status, and the list groups/sections tables by floor so the room's structure is readable at a glance.

**Table lifecycle** actions are wired in: create (pick floor → defaults), edit label/capacity/shape/status inline, delete (refused server-side if an active QR or open session is attached — `deleteTable` already guards this), and the existing QR generate/rotate/deactivate. All through existing mutations. **No new schema, mutation, or index.**

**BREAKING:** none. Purely additive views over existing `tables.*` / `qrCodes.*` APIs. The QR print path and floor-plan editor are untouched.

## Capabilities

### New Capabilities

- `table-management-list-view`: a sortable, filterable list of every table grouped by floor, with inline status and QR actions — the clear, ordered room overview that the current print grid does not provide.
- `per-floor-hierarchy`: floors ordered by `level` with table counts and status aggregates; the list sections tables by floor so the room's structure is readable at a glance.

### Modified Capabilities

- `seating-page`: gains a third view (`list`) on the existing `view` toggle alongside `qr` (card grid) and `plan` (floor editor). Header stats and floor ordering are derived the same way, so no existing behaviour changes.

### Out of scope (captured follow-ups — each needs its own spec + proof)

- `customizable-sidebar` + `role-gated-features`: let a user hide sidebar items and gate items by role (`owner/manager/waiter/kitchen`). Touches `AdminSidebar.svelte` and the per-user preference/role model.
- `per-qr-rules`: per-floor *and* per-QR management rules (e.g. QR active hours, per-table ordering policy). Touches `qrCodes` schema + admin UI.
- `party-size` + `bill-split`: "how many people are eating" and "split the bill" on the order flow. Touches the order/session schema (`orders`, `tableSessions`) and `/order` UI.
- `proper-logs`: an audit/history view of table and QR mutations. Touches a new audit log surface.

## Impact

- `apps/web-menu/src/routes/admin/seating/+page.svelte` (modified) — add the `list` view, floor filter, and inline table actions; extend the `view` toggle; derive floor ordering by `level`.
- `apps/web-menu/src/lib/components/admin/` (possible new `TableListView.svelte`) — extracted if the list logic would push the seating page past ~100 LOC, per the atomic-batching target. Decision in specs/design.
- `apps/web-menu/src/lib/i18n/strings/` — a small set of new list-view strings (column headers, floor filter, inline action labels); trilingual.
- No backend, schema, index, or mutation changes. `tables.*` and `qrCodes.*` APIs reused as-is.
