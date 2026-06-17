# Tasks — self-order-experience

> **Localhost-only.** Canonical backend = `packages/backend` (`anonymous:anonymous-agent` on `:3210`). Money = integer haléř. VAT 12% inclusive.
> HARD GATE: no step deploys, reads, or writes production. Owner validates in-browser.
> **Handoff:** `[x]` = done by Claude (verified). `[ ] (G)` = Gemini finishes. Each `(G)` task names the exact files + the acceptance check.

```mermaid
mindmap
  root((Self-order experience))
    A Foundation DONE
      placeOrder + getStats
      getOrderingEnabled toggle + seed
      /order page on canonical
      nav link + i18n
      $canonical alias + fs.allow
    B Pre-order
      scheduledFor field
      ≥15min + opening-hours guard
      time picker UI
    C Payments
      payment step UI
      wire capturePayment
      pay-at-counter path
    D Centralize
      rebind /order/[tableCode]
      rebind /admin/orders
      retire shadow backends
      web-menu layouts port
    E Showcase
      full-menu seed
      bolt-style SVG motion
```

## A. Foundation — DONE (Claude, verified)
- [x] `orders.placeOrder` (create→add×N→submit in one txn; server-authoritative price + option validation; VAT 12%; returns `{orderId, orderNumber, total}`) — verified via `convex run` (ORD-5, 90 Kč; rejected missing required option as designed)
- [x] `orders.getStats` (today count / active / completed / revenue haléř / per-status badges) — verified via `convex run`
- [x] `settings.getOrderingEnabled` query + `setOrderingEnabled` mutation; ships dark (absent row = OFF); seeded `ordering-enabled=true`
- [x] `web-site` `/order/+page.svelte` — public page on canonical (`menu.getFullMenu`, `orders.placeOrder`), site design system, Cents→Kč, server-validated option `<select>`s, cart drawer — verified in browser (menu renders, images load, options present)
- [x] Nav link `OBJEDNAT` between MENU and REZERVACE (desktop + mobile) + `navOrder` i18n (cs `Objednat` / en `Order` / zh `点餐`)
- [x] `$canonical` Vite alias → `packages/backend/convex`; `vite.config.ts` `fs.allow` widened to the backend

## B. Pre-order scheduling — (G) Gemini
- [ ] (G) Schema: add `scheduledFor: v.optional(v.number())` (epoch ms) to `orders` in `packages/backend/convex/schema.ts`. Acceptance: `convex dev` regenerates with no type error.
- [ ] (G) `placeOrder` accepts `scheduledFor?`; reject if `< now + 15*60_000` or outside opening hours (read hours from `settings`; add a `opening-hours` settings key + `getOpeningHours` query if absent). Acceptance: `convex run orders:placeOrder` with a 5-min-ahead time throws "lead time"; a 20-min-ahead time within hours succeeds.
- [ ] (G) Frontend: the order page's pre-order control (see C) sends `scheduledFor`; staff board (`getStats`/`listBoard`) sorts/labels by `scheduledFor ?? createdAt`. Acceptance: a scheduled order shows its pickup time on `/admin/orders`.

## C. Payment step (frontend by Claude, wiring by Gemini)
- [ ] Frontend payment step UI on `/order` (method = Pay online / Pay at counter, tip selector, summary) — Claude builds; provider-agnostic, no real gateway.
- [ ] (G) Wire "Pay online" → `payments.capturePayment` (the `activate-unified-commerce` stub) using an idempotency key = `orderId`; on `captured`, the order settles `pay-via-QR` and becomes completable. Acceptance: place order → pay online → `payments` row in `captured`, order `settled=true`, visible paid on `/admin/orders`.
- [ ] (G) Wire "Pay at counter" → record `pay-at-counter` settlement path (no capture); order shows unpaid until staff settle. Acceptance: matches `online-payments` spec scenario "Pay-at-counter records a deferred choice".
- [ ] (G) Surface typed payment errors in the UI (failed stub intent → re-payable, non-blocking). Acceptance: matches "Gateway failure surfaces as a typed result".

## D. Centralization (Gemini)
- [ ] (G) Re-bind `apps/web-site/src/routes/order/[tableCode]/+page.svelte` from shadow `api.*` (`menu.list`, `categories.list`, `orders.create`) to canonical (`$canonical`: `menu.getFullMenu`, `orders.placeOrder` with `source:'qr'`, `fulfillment:'dine-in'`, the scanned `sessionId` from `tableSessions.openOnScan`). Acceptance: scanning a seeded QR places a dine-in order bound to the table session.
- [ ] (G) Re-bind `apps/web-site/src/routes/admin/orders/+page.svelte` to `orders.listBoard` / `orders.getStats` / `orders.transitionOrder`; map the UI's status labels to the canonical `orderMachine` states (`submitted/confirmed/preparing/ready/served/completed/cancelled`). Acceptance: board is real-time (place an order in one tab → appears in the board tab without reload), status advance works through the domain guards.
- [ ] (G) Port `layouts.getActiveLayout` + `displayLayouts` table (+ seed an `order` layout) into `packages/backend` so `web-menu` `/order` stops crashing the socket; point web-menu at canonical. Acceptance: `web-menu` `/order` renders the ordering UI (not the dark "coming soon").
- [ ] (G) Retire `apps/web-site/convex` and `apps/web-menu/convex` once no caller references them; single canonical `convex dev` drives `:3210`. Acceptance: repo-wide grep for `$convex/_generated` and `../../../convex/_generated` returns only canonical references; both apps boot green.

## E. Showcase data + motion
- [ ] (G) Enrich `packages/backend/convex/seed.ts` to a representative **full menu** — multiple categories (dumplings, noodles, bao, sides, drinks), items with `nameLocal`, options, and `priceTiers` in haléř; attach image blobs (the `activate-unified-commerce` F2 pattern). Idempotent. Acceptance: `/order` shows ≥ 5 categories with images.
- [ ] Bolt-style SVG motion (Claude builds initial): animated hero mark, add-to-cart fly, cart spring, success animation; all gated on `prefers-reduced-motion`.
- [ ] (G) Motion polish pass + a11y audit (focus management on drawer/modals, reduced-motion verified). Acceptance: keyboard-only path can browse → add → checkout; reduced-motion disables transforms.

## F. Verify (each surface, before owner gate)
- [ ] (G) Browser e2e: `/order` browse → add (with required option) → pre-order time → pay online → confirmation; order appears paid + scheduled on `/admin/orders` live.
- [ ] (G) `pnpm -w run build` green; `convex run contractCheck` green (now includes a real stub capture per `online-payments`).
- [ ] (G) Update `tasks/lessons.md` if anything bit the migration; fill the change's Review section.
