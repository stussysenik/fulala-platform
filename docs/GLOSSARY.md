# Fulala Domain Glossary

> The shared vocabulary. Every term means the same thing in every file.
> When vocabulary is written down, you stop reverse-engineering meaning
> and start verifying behavior.

## Core entities

| Term | Means | Where it lives |
|---|---|---|
| **Table** | A physical dining surface. Has a QR code, capacity, shape, position on a floor plan. | `tables` (Convex), `floorPlans` (Convex) |
| **Order** | A customer's request. Has items, state, tender, ledger entries. One lifecycle for all order types. | `orders` (Convex), `orderLedger` (Convex) |
| **Order type** | How an order enters: `dine_in`, `preorder`, `delivery`, `retail`. Independent of tender. | `orders.orderType` |
| **Tender** | How an order is paid: `stripe`, `qerko`, `cash`. Independent of order type. | `orders.tender`, `orderPayments` (Convex) |
| **QR code** | A crypto-random token bound to a table. Scanning it opens an ordering session. Rotatable, deactivatable. | `qrCodes` (Convex) |
| **Session** | A guest's visit. Tied to a table via QR scan. Has a cart that becomes an order. | client-side + `sessions` (Convex) |
| **Ledger** | Hash-chained append-only record of all order state transitions. The source of truth for order history. | `orderLedger` (Convex), `ledgerHead` (Convex) |
| **Ledger entry** | One state transition. Has a hash linking it to the previous entry. Tamper-evident. | `orderLedger` (Convex) |

## Menu + display

| Term | Means | Where it lives |
|---|---|---|
| **Item** | A dish or product. Has names (cs/en/zh), price, category, availability, dietary tags. | `menuItems` (Convex) |
| **Category** | A group of items (e.g., "Dumplings", "Noodles"). Has a display name and sort order. | `categories` (Convex) |
| **Section** | A composable block on a display (menu category, banner, text). | `displaySections` (Convex) |
| **Display** | A TV screen rendering a CanvasDoc. Identified by slug. | `displays` (Convex) |
| **CanvasDoc** | A composed layout of nodes for a display. Draft → publish → versioned. | `canvasDocs` (Convex) |
| **Node** | One element on a canvas: text, foodItem, foodGrid, banner, image, shape, section. | `CanvasDoc.nodes` |
| **Slug** | A display identity (e.g., `tv-dumplings`, `tv-noodles`, `tv-info`). | route param + `displays` |
| **Publish** | Promote a draft CanvasDoc to live display. Creates a version snapshot. | `publish` mutation |
| **Version** | A snapshot of a CanvasDoc at publish time. Restorable. | `displayVersions` (Convex) |
| **Phase** | Editor state machine: `creating` → `editing` → `previewing` → `exporting`. | `machine.ts` |

## Staff + access

| Term | Means | Where it lives |
|---|---|---|
| **Staff** | A user with a role. Authenticated via Convex Auth (Google or PBKDF2). | `users` (Convex) |
| **Role** | `owner` > `manager` > `waiter` > `kitchen`. Gates mutations server-side. | `users.role`, `staffActions.ts` |
| **Admin** | The staff-only surface at `/admin`. One layout, one shell, one source of truth. | `apps/fulala/src/routes/admin/` |
| **Command center** | The admin dashboard. Shows tables, QR codes, live order board. | `admin/+page.svelte` |
| **Board** | The kitchen display system (KDS). Real-time order board grouped by state. | `admin/board/` |

## Payments + money

| Term | Means | Where it lives |
|---|---|---|
| **Payment** | A tender-specific record of money movement. Reconciled against an order. | `orderPayments` (Convex) |
| **Payment intent** | A Stripe payment intent. Server-created, client-confirmed. | `payments.createPaymentIntent` |
| **Webhook** | An external callback (Stripe) that updates payment state idempotently. | `stripe/webhook` |
| **Reconciliation** | Matching a payment against its order. A payment is reconciled or it didn't happen. | `paymentState.markPaid` |

## Guest-facing

| Term | Means | Where it lives |
|---|---|---|
| **Storefront** | The marketing site at `/`. Home, story, contact, gallery. | `(marketing)` route group |
| **Menu page** | The public menu display at `/menu`. | `menu/+page.svelte` |
| **Ordering** | The guest order flow at `/order`. Table-scoped cart → submit. | `order/` |
| **Reservations** | Public booking at `/reservations`. | `reservations/+page.svelte` |
| **TV signage** | Vertically-mounted webOS screens rendering displays. No cursor, no interaction. | `(tv)` route group |

## Technical

| Term | Means | Where it lives |
|---|---|---|
| **DocStore** | Persistence port for CanvasDocs. Interface, not implementation. | `canvas/store.ts` |
| **InMemoryDocStore** | Test/Storybook adapter for DocStore. No backend. | `canvas/store.ts` |
| **AdminShell** | Shared admin chrome: sidebar nav, user/env, command bar. | `@fulala/admin` |
| **Runes** | Svelte 5 reactivity: `$state`, `$derived`, `$effect`, `$props`. The state model. | everywhere |
| **Convex** | The backend. One deployment (`cheery-setter-27`), one source of truth. | `convex/` |
| **Seam** | A swap point. DocStore, AdminShell, payment provider — interfaces that hide implementations. | throughout |

## States + lifecycles

| Term | Means |
|---|---|
| **Order state** | `draft` → `submitted` → `confirmed` → `preparing` → `ready` → `completed` (or `cancelled`) |
| **Editor phase** | `creating` → `editing` → `previewing` → `exporting` |
| **Item readiness** | An item is "ready" when it has name + price + category. Drafts are hidden from customers. |
| **QR status** | `active` (scannable) → `rotated` (superseded) → `deactivated` (blocked) |
