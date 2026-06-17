# Unified Admin — Lenses, Payments, Tunnel & Editable Floor Plan

**Date:** 2026-06-17
**Status:** Slice 1 in progress

## Context

`/admin` is the operational hub for FULALA. There is one shared source of truth in
Convex (tables, orders, menu, payments — the "DAG"). The goal is **role-based lenses**:
focused HUDs over that shared data, each exposing only the primitives a department
needs. `/admin` is where everyone converges; each lens is a focused workspace.

Lenses (capstone, designed separately when reached):
- **`/order` (front-of-house)** — take orders; few primitives; clear "processing" state; fire to kitchen.
- **Kitchen (KDS)** — fired tickets; **double-verify handshake**: kitchen marks done **+ photo evidence** + message back to FOH.
- **`/manage`** — menu management: items, allergens, modifiers, schedules.
- **`/manage` accounting** — payments, settlement, day totals.

Lenses must compose from **shared primitives** (one `TableNode`, one `OrderTicket`,
one `MenuItem`), re-skinned per HUD — not forked copies.

## Slice plan (delivery order)

| # | Slice | Notes |
|---|-------|-------|
| 1 | Click node → edit **title + person count**; verify realtime | This doc. Frontend-only. |
| 2 | Embedded **Stripe Payment Element** (card + Apple Pay in-page) | Adds `createPaymentIntent` backend path; installs `@stripe/stripe-js`. |
| 3 | **Cloudflare tunnel** automation for localhost (+ webhook URL) | Unblocks device + webhook testing for slice 2. |
| 4 | **Department lenses** (order / kitchen+evidence / manage / accounting) | Own brainstorm/spec; composes shared primitives. |

---

## Slice 1 — editable table nodes + verified real-time

**Target file:** `apps/web-site/src/routes/admin/tables/floor-plan/+page.svelte`
**Backend:** none — `api.tables.update` already accepts `name` + `capacity`.

### Current behavior
- Click a node (no drag) → cycles status (`available→occupied→reserved→cleaning`), or
  in party mode opens a color picker.
- Drag → moves node, persists via `api.tables.updatePosition`.

### Change
- A plain click (no drag, not party mode) opens an **inline edit popover anchored to
  the node** (mirrors the existing color-picker overlay + `pickerPos` positioning).
- Popover fields:
  - **Title** (`name`) — text input.
  - **Person count** (`capacity`) — stepper (− / value / +), min 1.
  - **Status** — compact 4-way segmented control (preserves old click-to-cycle, now
    explicit). Writes via `api.tables.updateStatus`.
  - **Shape** — secondary 3-way (`round/square/rectangle`), optional.
- **Save** writes name/capacity/shape via a single `api.tables.update`; optimistic
  local update + `draw()` so the canvas repaints instantly, Convex reactivity confirms.
- Mousedown on empty canvas closes the popover (already clears overlays).
- Header/help text updated: "Click = edit · Drag = move".

### Real-time verification (acceptance)
- Edit title/capacity in one `/admin` window → a second `/admin` window repaints with
  the new value within the draw loop, no reload.
- Drag-position and capacity edits do not race (sync `$effect` already pauses while
  `draggingId` is set; edits go through draft state, not `localTables`).

### Out of scope (Slice 1)
Payments, tunnel, department lenses, kitchen evidence. Popover/primitive extraction
into a shared component is deferred to Slice 4.
