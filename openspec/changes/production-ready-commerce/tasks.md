# Tasks — production-ready-commerce

> All work runs against the local canonical deployment (`anonymous:anonymous-agent` on `:3210`). Production (`cheery-setter-27`) and `menu.fulala.cz` are **read-only**. No `convex deploy` / `vercel deploy`. Sandbox/test payment keys only.

## 1. Schema foundations (additive, no destructive migration)

- [x] 1.1 Add `intentRef` (optional) to `payments` and widen `provider` usage to `'stub' | 'comgate' | 'stripe'` (string already permits; document the union in code).
- [x] 1.2 Add append-only `paymentEvents` table: `paymentId?`, `orderId`, `provider`, `type`, `fromStatus?`, `toStatus?`, `externalRef?`, `eventKey?`, `createdAt`; indexes `by_order`, `by_payment`, `by_event_key`.
- [x] 1.3 Confirm `paymentStatus` covers `requires_payment | processing | captured | failed | refunded | voided`; extend if missing. (Already complete in schema.)
- [x] 1.4 `npx convex dev` against `:3210` picks up schema with no migration error; commit schema.

## 2. Provider seam v2 (action + internal mutations + router)

- [x] 2.1 `lib/payments/router.ts`: pure `resolveProvider({ channel, currency, env })` — stub when no real keys; Comgate for QR/CZK; Stripe for web; explicit env override wins. Unit-test the policy. (7 tests green.)
- [ ] 2.2 Refactor `payments.ts`: split `capturePayment` into an idempotent settlement entry that delegates to a `startPayment` **action** for network providers; keep the stub path synchronous.
- [ ] 2.3 Internal mutations `recordAuthorized` / `recordCaptured` / `recordFailed` — all DB writes transactional, idempotent on `idempotencyKey`; each writes a `paymentEvents` row.
- [ ] 2.4 Existing headless contract check still passes via the stub (no regression).

## 3. Comgate adapter + webhook

- [ ] 3.1 Confirm Comgate sandbox endpoints, params, and return/signature verification from current Comgate docs (resolve design Open Question).
- [ ] 3.2 `lib/payments/comgate.ts`: implement `PaymentProvider` over Comgate REST (hosted-page redirect, CZK, haléř amount), returning typed `Result`; map declines→`declined`, unreachable/timeout→`provider_unavailable`.
- [ ] 3.3 `convex/http.ts`: `POST /webhooks/comgate` `httpAction` — verify signature/secret, re-fetch status, call `payments.applyProviderEvent`.
- [x] 3.4 `payments.applyProviderEvent` internal mutation — idempotent on `eventKey` via `paymentEvents.by_event_key`; capture event → `captured` + `applySettlement(order,'paid')`. (Provider-agnostic core `settleFromProviderEvent` + dev-gated `devSimulateProviderEvent`; duplicate-webhook idempotency proven by stress S6.)
- [ ] 3.5 Sandbox e2e via tunnel: scan → order → Comgate test pay → webhook settles → board shows paid.

## 4. Stripe adapter + webhook

- [ ] 4.1 Add `stripe` dependency; implement `lib/payments/stripe.ts` via PaymentIntents using `fetch`/REST in an action (avoid Convex-runtime-incompatible SDK calls); typed `Result`.
- [ ] 4.2 `POST /webhooks/stripe` `httpAction` — verify `Stripe-Signature` HMAC with `STRIPE_WEBHOOK_SECRET`; route `payment_intent.succeeded` → `applyProviderEvent`.
- [ ] 4.3 Test-mode e2e via tunnel: web online order → Stripe test card → webhook settles → board shows paid.
- [ ] 4.4 Verify card decline test card surfaces a typed `declined` and leaves order re-payable.

## 5. PCI posture + secrets

- [ ] 5.1 Ensure all card entry is provider-hosted (Stripe Elements/Checkout, Comgate redirect); no PAN/CVV form on our domain.
- [ ] 5.2 Read all keys/secrets from Convex env; absence ⇒ stub; document `.env` examples; never commit keys; `PAYMENTS_LIVE` defaults off.
- [ ] 5.3 Verification check: no `payments`/`paymentEvents` row or log line contains card data.

## 6. Reconciliation repair

- [ ] 6.1 `payments.reconcileOrder(orderId)` action — query provider for the order/intent, converge local state, write a `reconcile` `paymentEvents` row.
- [ ] 6.2 Manual trigger + dev launcher entry; verify a simulated dropped-webhook order is repaired to settled.

## 7. Real catalog import (read-only)

- [ ] 7.1 `scripts/import-catalog.mjs`: read the real catalog from `menu.fulala.cz` / read-only client against `cheery-setter-27`; assert write target host is local `:3210`.
- [ ] 7.2 Map to canonical schema (categories, items, options, tiers, allergens; prices integer haléř); idempotent match by `itemCode`; idempotent image attach.
- [ ] 7.3 Emit `catalog-provenance.json` (source, timestamp, counts, importer version); commit manifest (not data dumps with secrets).
- [ ] 7.4 Re-seed local; verify category/item/price parity with the live menu; menu renders with images.

## 8. order-operations (KDS + ops dashboard)

- [ ] 8.1 KDS route consuming `orders.listBoard` (indexed, live states only): tiles grouped by state, line items + options, fulfilment type, scheduled time.
- [ ] 8.2 Age/SLA "hot cue": time-in-state with two escalating thresholds; pre-orders surface by due time within the lead window.
- [ ] 8.3 Settlement/payment status on tiles; disable/warn complete when unpaid.
- [ ] 8.4 One-tap transitions via `transitionOrder` with `stateVersion`; offer only legal transitions; on stale-version reject, refresh rather than overwrite.
- [ ] 8.5 Ops dashboard visualization from `orders.getStats` (count, active/completed, settled revenue Kč, per-status), live.

## 9. commerce-verification suite

- [x] 9.1 `packages/domain`: add `fast-check`; property tests — money conservation, VAT consistency, bill-split exactness. (5 properties green; 84 domain tests total.)
- [x] 9.2 Domain exhaustiveness test — every illegal order-machine (from,to) rejected; every legal one accepted; completion gated on settlement. (45 tests green: full cartesian product + settlement gate.)
- [x] 9.3 `packages/backend/scripts/stress.mjs` concurrency driver (`ConvexHttpClient` → `:3210`): parallel double-submit, double-capture (same key), version-race transitions, parallel QR scans, duplicate-webhook delivery; assert invariants. (Local-only guard; 7/7 hold.)
- [x] 9.4 Fault injection: provider decline/unavailable — no phantom capture, order re-payable. (Green. Timeout + reconciliation convergence lands with Phase 6.)
- [x] 9.5 `pnpm verify:commerce` aggregates domain+backend suites then the stress driver; exits non-zero naming the violated invariant.

## 10. Centralization cutover (strangler)

- [ ] 10.1 Ensure canonical has `menu.getFullMenu`, `settings.getTheme`, `settings.getCustomerInfo`, `analytics.*` (close `centralize-menu-surface-backend` Phase 1 gap); no `FunctionPathNotFound`.
- [ ] 10.2 Re-bind `web-menu` reads to canonical; browser-verify at `:5180`.
- [ ] 10.3 Re-bind `/order/[tableCode]` + `/admin/orders` to canonical; wire pay buttons to the provider-routed `capturePayment`.
- [ ] 10.4 Point `web-site` so `fulala.cz/menu` renders the canonical catalog.
- [ ] 10.5 Retire `apps/web-site/convex` and `apps/web-menu/convex` once every caller is migrated and verified.

## 11. Verification & owner gate

- [ ] 11.1 `pnpm verify:commerce` green; headless contract check drives create→submit→pay-via-QR→provider capture→webhook→complete (no direct settle).
- [ ] 11.2 Browser walkthrough on localhost: scan QR → order → sandbox pay → settled → KDS reflects → complete; web online order via Stripe test.
- [ ] 11.3 Owner visual validation on fresh localhost; confirm no production data was written (provenance manifest + read-only assertion).
- [ ] 11.4 `openspec validate production-ready-commerce` clean; ready to archive (sync deltas into specs on archive).
