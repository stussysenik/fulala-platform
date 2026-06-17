## Why

`activate-unified-commerce` makes the commerce **backend** real on the canonical deployment (menu with images, QR + table sessions, a stub payment provider with idempotent capture and reconciliation). What it does **not** deliver is a consumer-facing place to actually order: the only customer order surface that existed was the QR-scoped `/order/[tableCode]` page (wired to the retired shadow backend) and a `web-menu` `/order` page that ships dark behind a kill switch and crashes the websocket on a missing `layouts` function. A guest who opens the site has **no public way to browse and order**, and `localhost:5181/order` returned a hard 404.

A ground-truth audit of the running code (2026-06-17) established three things:

1. **The stack is fragmented across three Convex backends** — `packages/backend` (canonical, domain-driven), `apps/web-site/convex` (a parallel simpler impl the web-site UI calls), and `apps/web-menu/convex` (legacy TV/layouts). Both apps' browsers connect to `:3210` (the canonical deployment) but call functions that live only in their own shadow backend → `FunctionPathNotFound` socket loops → nothing renders. This fragmentation is the single obstacle to a "lean, liftable" stack.

2. **The canonical backend was missing a one-shot order surface and a kill-switch read.** `settings.getOrderingEnabled` did not exist; the order page is gated on it, so it could never enable.

3. **There is no pre-order, no payment UI, and no full-menu showcase.** The owner wants guests to pre-order with a lead time (~15 min), pay online (built out in the UI, wired to the existing payment stub), and see a menu that looks real — all in the site's design language, animated.

This change delivers the **consumer self-order experience** on the canonical backend — the missing front half of the loop whose back half `activate-unified-commerce` already specs — and completes the centralization so both apps are thin clients of one backend.

## What Changes

- **NEW** `self-order` capability: a public `/order` page on `web-site`, in the site design system, sitting in the nav between Menu (`/menu`) and Rezervace (`/reservations`). Browse the live menu (grouped categories, images, options), build a cart with server-validated options, choose **ASAP or a scheduled pre-order time (≥ 15 min lead, within opening hours)**, enter the **payment step** (pay-now-online vs pay-at-counter, tip), and receive a confirmation with a server-authoritative order number.
- **NEW** `orders.placeOrder` mutation on the canonical backend: one transaction that creates a draft, appends every line server-authoritatively (price + option validation from the DB, VAT 12% inclusive), and submits — the convenience surface a web/QR guest calls once at checkout. **(DONE — Claude.)**
- **NEW** `settings.getOrderingEnabled` query + `setOrderingEnabled` toggle; ordering ships dark and is enabled by seed for the local demo. **(DONE — Claude.)**
- **NEW** pre-order scheduling: an optional `scheduledFor` (epoch ms) on orders, validated ≥ 15 min ahead and inside opening hours; the staff board groups/sorts by fulfilment time. **(Backend: Gemini.)**
- **MODIFIED (centralization)** `web-site` consumes the canonical backend for the order + staff surfaces via a `$canonical` alias (Vite `fs.allow` widened). The QR-scoped `/order/[tableCode]` page and the staff `/admin/orders` board are re-bound from the shadow backend's `api.*` to the canonical contract (`menu.getFullMenu`, `orders.placeOrder`/`listBoard`/`transitionOrder`, `orders.getStats`). The two shadow backends are retired once every caller is migrated. **(Mostly Gemini.)**
- **MODIFIED (payments)** The payment step's "Pay online" path calls the existing `activate-unified-commerce` stub (`payments.capturePayment`), and "Pay at counter" records the `pay-at-counter` settlement path; the dead pay buttons become live. The frontend is built to the provider seam so only the adapter changes when a real gateway (Comgate/Stripe) is introduced. **(Frontend: Claude. Wiring: Gemini.)**
- **MODIFIED (showcase data)** `seed.ts` is enriched from a 2-item stub to a representative **full menu** (multiple categories, items, options, price tiers in haléř) so the page demonstrates real behavior. **(Gemini.)**
- **NEW (motion)** Tasteful, bolt-style SVG/micro-interaction animation across the order flow (animated hero mark, add-to-cart motion, cart spring, success animation), respecting `prefers-reduced-motion`. **(Claude, with polish tasks for Gemini.)**

## Capabilities

### New Capabilities
- `self-order`: A public, table-agnostic self-order surface on the canonical backend — browse → cart (server-validated options) → pre-order time → payment (online stub / pay-at-counter) → confirmation — consumed by `web-site`, real-time via Convex subscriptions, in the site design system, animated.

### Modified Capabilities
- `online-payments` (from `activate-unified-commerce`): gains the **consumer payment UI** that drives `capturePayment` / records pay-at-counter; the provider seam is unchanged.
- `menu-display` (from `activate-unified-commerce`): the seed grows to a full representative menu; `getFullMenu` is the single read path for the order surface.

## Impact

- **Code (DONE — Claude):** `packages/backend/convex/orders.ts` (`placeOrder`, `getStats`), `settings.ts` (`getOrderingEnabled`/`setOrderingEnabled`), `seed.ts` (ordering flag). `apps/web-site`: new `src/routes/order/+page.svelte`, `$canonical` alias (`svelte.config.js`), widened `vite.config.ts` `fs.allow`, nav link + `navOrder` i18n (cs/en/zh).
- **Code (TODO — Gemini):** pre-order `scheduledFor` (schema + `placeOrder` arg + opening-hours validation); re-bind `/order/[tableCode]` and `/admin/orders` to the canonical contract; wire the payment step to `payments.capturePayment`; enrich `seed.ts` to the full menu; retire `apps/web-site/convex` + `apps/web-menu/convex`; port `layouts.getActiveLayout` + `displayLayouts` so `web-menu` `/order` runs on canonical; animation polish.
- **Data:** Local/dev Convex only (`anonymous:anonymous-agent` on `:3210`). No read/write to any production deployment (`cheery-setter-27`, `jovial-perch-285`).
- **Deployment:** Localhost-only, same hard gate — no `vercel deploy`, no `convex deploy`. Owner validates in-browser.
- **Risk:** Bounded — `placeOrder` is additive and server-authoritative; the centralization is a strangler (each caller migrated and verified before shadow backends are deleted); payments ride an existing stub with no external IO. Highest-risk edits are the app re-point (could blank a surface if canonical isn't seeded) and the seed enrichment — both localhost, reversible, verified before the owner gate.
- **Relationship:** Consumes `activate-unified-commerce` (payments stub, menu-display, table-sessions) and completes the front half of its loop; advances `establish-unified-platform` Phases 3/6/8 and `centralize-menu-surface-backend`.
