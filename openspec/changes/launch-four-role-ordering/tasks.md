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
- [x] 2.1 Add `"cancelled"` terminal state to the order status projection in `convex/schema.ts`.
- [x] 2.2 Add `cancelOrder(orderId, reason)` mutation (allowed from active/submitted/preparing/ready) appending an `orderLedger` event.
- [x] 2.3 Enforce `ALLOWED_TRANSITIONS` (from `src/lib/domain/orderStateMachine.ts`) inside `submitOrder`, `kds.advance`, `kds.complete` — reject illegal transitions.
- [x] 2.4 Align client machine terminal naming with server (`served`/`completed`); no table reshape.
- [x] 2.5 Verify: full path customer→submit→preparing→ready→served→completed enforces order; an illegal jump throws; cancel from a mid-state lands `cancelled` + ledger row. _(landed; `scripts/verify-lifecycle.mjs` 15/15.)_

## 3. Payments completion — capability `online-payments`
- [x] 3.1 [P] Add `paymentMethod: "card" | "cash" | "pending"` and `payContext: "qr" | "counter"` to the order schema; default `pending`/derived.
- [x] 3.2 [P] Cash/counter path: a `markCashPaid` mutation (manager+) sets `paymentStatus: "paid"`, `paymentMethod: "cash"` + ledger event; skips PaymentIntent.
- [x] 3.3 `refundOrder(orderId, reason)` action (manager+): Stripe refund → idempotent internal mutation sets `paymentStatus: "refunded"` + ledger event (mirror webhook→`markPaid`).
- [x] 3.4 Surface method/context + refunded state on the order tracker and admin board.
- [x] 3.5 Verify: card pay-via-QR loop green (existing); cash-at-counter marks paid without Stripe; refund of a paid order flips to `refunded` once, idempotently. _(landed; `scripts/verify-payments.mjs` 17/17.)_

## 4. Consolidate web-site onto canonical — capability `unified-backend`
- [ ] 4.1 Repoint `apps/web-site/.env.local` `CONVEX_DEPLOYMENT`/`PUBLIC_CONVEX_URL` → `fleet-corgi-5`.
- [ ] 4.2 Migrate web-site CMS data into `fleet-corgi-5` by **copy** (export from `:3214` → import), no overwrite of canonical tables.
- [x] 4.3 Retire web-site's duplicate commerce surfaces: delete `/admin/{orders,tables,tables/floor-plan,qr-codes,menu,categories}` and guest `/order/[tableCode]`; first grep for inbound links and remove/redirect them. _(landed in code, `cdfd10d`; `$convex` alias → `../web-menu/convex`.)_
- [ ] 4.4 Verify web-site's kept surfaces (marketing, `/gallery`, `/reservations`, CMS admin) read canonical data correctly; old `:3214` deployment left intact as snapshot.
- [ ] 4.5 Verify: both apps run against `fleet-corgi-5` only; no remaining call to the old `_site` deployment; `pnpm check` green for both apps.

## 5. Deploy with recoverable history
- [ ] 5.1 Promote `fulala-platform-menu` to a Convex **prod** deployment (`npx convex deploy`); seed/import canonical data into prod by copy.
- [ ] 5.2 Link a new isolated Vercel project `fulala-platform` (team `senik`), `@sveltejs/adapter-vercel`, env wired to Convex prod; **never** touch live `fulala-public`/`fulala-live-menu`.
- [ ] 5.3 Pre-launch hardening: real auth hash (Argon2id/scrypt, fixes F4), env validation, build green; confirm Vercel preview-per-push gives recoverable historical URLs.
- [ ] 5.4 Update root `README.md` "Backend consolidation" live tracker → reflect single-backend + deploy state; record provisioning history.
- [ ] 5.5 Verify: deploy preview → smoke test the four-role loop end-to-end → promote to production; a prior commit's preview URL still renders its frozen state.

---

## Session scope note (2026-07-01)
**Full build, "local == cloud-dev, staged but NOT deployed."** Do WS6–WS8 + the
local half of WS4 now; leave the **prod cutover** (WS5: `convex deploy`, Vercel
promote, DNS nameserver delegation, old-project decommission) for a later deploy
session. Decision on hosting: **no self-hosting** — compute stays Vercel + Convex
Cloud; **Hetzner = DNS authority only**.

## 6. Unify environment + analytics — capability `unified-backend`
- [ ] 6.1 Make root `.env.local` the single developer source of truth. Classify every var: **frontend-public** (`PUBLIC_*`/`VITE_*` — Convex URLs, Stripe *publishable*, QR base, live-menu URL, PostHog key+host) vs **Convex-deployment** (`npx convex env set`: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) vs **ops-only** (`HETZNER_API_TOKEN`, PostHog project id — never reaches the browser or a build).
- [ ] 6.2 Write `docs/ENV.md` (the authoritative var → where-it-lives → why table) and align each app's `.env.example` to it.
- [ ] 6.3 Wire PostHog: add `posthog-js`, init once per app with `PUBLIC_POSTHOG_KEY` (=`POSTHOG_PROJECT_TOKEN`) + `PUBLIC_POSTHOG_HOST=https://us.i.posthog.com` (US Cloud); autocapture pageviews + a few domain events (order submitted / paid / KDS advance). Guard so it no-ops when the key is unset (local).
- [ ] 6.4 Verify: both apps build with only the unified env; PostHog receives events from a local run; no secret is present in any `PUBLIC_*` var or client bundle.

## 7. Domains / DNS — already on Vercel (no Hetzner) — capability `deploy`
Confirmed 2026-07-01 via Vercel API: `fulala.cz`/`www.fulala.cz` live on project
`fulala-public`; `menu.fulala.cz`/`live-menu.fulala.cz` on `fulala-live-menu`. DNS is
Vercel-managed, so ownership already exists — **Hetzner is dropped**; its Cloud token
in `.env.local` is now unused and safe to remove.
- [x] 7.1 Confirm DNS provider — it's Vercel; no external DNS zone needed.
- [ ] 7.2 Deploy-time cutover (part of WS5): reassign `menu.fulala.cz` + `live-menu.fulala.cz` → new `fulala-platform` **web-menu** project; `fulala.cz` + `www.fulala.cz` → new `fulala-platform` **web-site** project. A domain attaches to one project at a time, so the move is remove-from-old → add-to-new (instant, reversible).
- [ ] 7.3 Keep the old projects until the reassigned domains verify green, then decommission (WS8).

## 8. Consolidate to one Vercel home — capability `deploy`
- [ ] 8.1 Inventory all Vercel projects (team `senik`); map each fulala-* to **canonical** (`fulala-platform` × web-menu/web-site) / **drift** (duplicates to delete) / **sacred-live** (`fulala-public`, `fulala-live-menu` — never touch).
- [ ] 8.2 Prep the unified env on the canonical project(s) from `docs/ENV.md` (do not promote/deploy).
- [ ] 8.3 Produce the keep/delete decommission proposal for approval. **Delete nothing** until confirmed + until prod cutover verified.
