# Tasks — launch-four-role-ordering

Ordered for one focused push. Each workstream ends in a Verify item. `[P]` = parallelizable.

## 0. Pre-flight
- [x] 0.1 Commit the already-pushed CMS merge (schema + `media/story/gallery/reservations/auth` modules) on `fleet-corgi-5` so the canonical source is in git, not just the cloud dev deployment.
- [x] 0.2 Confirm `npx convex dev` (from `apps/web-menu`) is green against `fleet-corgi-5`; `pnpm --filter @fulala/web-menu check` passes as a baseline.

## 1. Access control (the production blocker) — capability `access-control`
- [x] 1.1 Extend role enum to `owner | manager | waiter | kitchen` in `convex/schema.ts` (`adminUsers.role`); migrate existing `staff` rows → `waiter`. _(0 existing rows on fleet-corgi-5; set enum directly.)_
- [x] 1.2 Add `requireRole(ctx, roles[])` + `getUserFromToken(ctx, token)` helpers in `convex/auth.ts` (resolve `adminSessions` token → user → role; throw on missing/expired/insufficient).
- [x] 1.3 Guard every mutating staff/admin function with `requireRole`: menu/tables/qrCodes/displaySections/settings/layouts/events mutations (manager+), `kds.advance`/`kds.complete` (kitchen+), `completeOrder` (waiter+) / `deleteOrder` (manager+), user management (owner only). Leave the **guest** order path (own-session) unguarded. _(payments take/refund + cancelOrder land in WS2/WS3.)_
- [x] 1.4 Client route guard in `src/routes/admin/+layout.svelte`: redirect unauthenticated → `/admin/login`; redirect `kitchen` → `/admin/board` (board-only); role-filtered nav. Replaced the shared-password cookie (`hooks.server.ts`) with real `adminUsers`/`adminSessions` login; token auto-attached via `useAdminMutation`.
- [x] 1.5 Verify: invalid token → Unauthorized; waiter → Forbidden on manager+ ops; waiter allowed on KDS; guest (sessionId only) order created; 12 tables provisioned + queryable on canonical. _(Verified via `npx convex run`.)_

## 2. Order lifecycle — capability `order-orchestration`
- [ ] 2.1 Add `"cancelled"` terminal state to the order status projection in `convex/schema.ts`.
- [ ] 2.2 Add `cancelOrder(orderId, reason)` mutation (allowed from active/submitted/preparing/ready) appending an `orderLedger` event.
- [ ] 2.3 Enforce `ALLOWED_TRANSITIONS` (from `src/lib/domain/orderStateMachine.ts`) inside `submitOrder`, `kds.advance`, `kds.complete` — reject illegal transitions.
- [ ] 2.4 Align client machine terminal naming with server (`served`/`completed`); no table reshape.
- [ ] 2.5 Verify: full path customer→submit→preparing→ready→served→completed enforces order; an illegal jump throws; cancel from a mid-state lands `cancelled` + ledger row.

## 3. Payments completion — capability `online-payments`
- [ ] 3.1 [P] Add `paymentMethod: "card" | "cash" | "pending"` and `payContext: "qr" | "counter"` to the order schema; default `pending`/derived.
- [ ] 3.2 [P] Cash/counter path: a `markCashPaid` mutation (manager+) sets `paymentStatus: "paid"`, `paymentMethod: "cash"` + ledger event; skips PaymentIntent.
- [ ] 3.3 `refundOrder(orderId, reason)` action (manager+): Stripe refund → idempotent internal mutation sets `paymentStatus: "refunded"` + ledger event (mirror webhook→`markPaid`).
- [ ] 3.4 Surface method/context + refunded state on the order tracker and admin board.
- [ ] 3.5 Verify: card pay-via-QR loop green (existing); cash-at-counter marks paid without Stripe; refund of a paid order flips to `refunded` once, idempotently.

## 4. Consolidate web-site onto canonical — capability `unified-backend`
- [ ] 4.1 Repoint `apps/web-site/.env.local` `CONVEX_DEPLOYMENT`/`PUBLIC_CONVEX_URL` → `fleet-corgi-5`.
- [ ] 4.2 Migrate web-site CMS data into `fleet-corgi-5` by **copy** (export from `:3214` → import), no overwrite of canonical tables.
- [ ] 4.3 Retire web-site's duplicate commerce surfaces: delete `/admin/{orders,tables,tables/floor-plan,qr-codes,menu,categories}` and guest `/order/[tableCode]`; first grep for inbound links and remove/redirect them.
- [ ] 4.4 Verify web-site's kept surfaces (marketing, `/gallery`, `/reservations`, CMS admin) read canonical data correctly; old `:3214` deployment left intact as snapshot.
- [ ] 4.5 Verify: both apps run against `fleet-corgi-5` only; no remaining call to the old `_site` deployment; `pnpm check` green for both apps.

## 5. Deploy with recoverable history
- [ ] 5.1 Promote `fulala-platform-menu` to a Convex **prod** deployment (`npx convex deploy`); seed/import canonical data into prod by copy.
- [ ] 5.2 Link a new isolated Vercel project `fulala-platform` (team `senik`), `@sveltejs/adapter-vercel`, env wired to Convex prod; **never** touch live `fulala-public`/`fulala-live-menu`.
- [ ] 5.3 Pre-launch hardening: real auth hash (Argon2id/scrypt, fixes F4), env validation, build green; confirm Vercel preview-per-push gives recoverable historical URLs.
- [ ] 5.4 Update root `README.md` "Backend consolidation" live tracker → reflect single-backend + deploy state; record provisioning history.
- [ ] 5.5 Verify: deploy preview → smoke test the four-role loop end-to-end → promote to production; a prior commit's preview URL still renders its frozen state.
