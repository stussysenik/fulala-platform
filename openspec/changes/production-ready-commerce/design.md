## Context

The commerce backend (`packages/backend/convex`) already implements the order lifecycle (XState-mirrored `transitionOrder` with `stateVersion`), table sessions, QR provisioning, and a **synchronous stub** payment flow (`payments.capturePayment` → `lib/payments/stubProvider` → `applySettlement`). The `PaymentProvider` seam (`lib/payments/provider.ts`) is correctly designed: every operation returns a typed `Result<T>` (`{ ok }` / `{ ok:false, error }`), amounts are integer haléř, and the comment already anticipates that "a real network provider would move the authorize/capture calls into a Convex action behind the same interface."

Three structural facts shape this design:

1. **Convex mutations cannot perform network I/O.** The stub runs inside a mutation because it is pure. Comgate and Stripe require HTTPS calls, so the real capture path **must** run in a Convex **action**, which then calls internal mutations to persist results transactionally. This is the single largest shape change.
2. **There is no `http.ts`.** Provider webhooks (the authoritative settlement signal) need a Convex `httpAction` router with signature verification.
3. **The real catalog is in production (`cheery-setter-27`) / `menu.fulala.cz`, which is read-only.** All build/test runs against the local anonymous deployment on `:3210`. Real money is a future, owner-authorized step — everything ships sandbox/test by default.

Stakeholders: the owner (real-money readiness, "cannot fail", scale), kitchen/floor staff (operations surface), and guests (pay-via-QR).

```mermaid
flowchart TD
    G[Guest: scan QR / web] -->|browse + cart| ORD[orders.placeOrder mutation]
    ORD -->|server-authoritative totals haléř, VAT 12%| DB[(Convex canonical :3210)]
    G -->|Pay online| PAY[payments.startPayment ACTION]
    PAY --> ROUTER{provider router}
    ROUTER -->|stub| STUB[stubProvider pure]
    ROUTER -->|CZK / table| CG[Comgate adapter fetch REST]
    ROUTER -->|online| ST[Stripe adapter PaymentIntent]
    CG --> HOSTED[provider-hosted payment UI]
    ST --> HOSTED
    HOSTED -->|async, authoritative| WH[http.ts webhook httpAction]
    WH -->|verify signature + idempotency| SETTLE[internal mutation: record + applySettlement]
    STUB --> SETTLE
    SETTLE --> DB
    DB -->|live subscription| KDS[order-operations KDS + ops dashboard]
    DB -->|live subscription| BOARD[admin/orders board]
    RECON[reconciliation repair] -.queries provider.-> DB
    VERIFY[commerce-verification harness] -.parallel actors + fault injection.-> DB
    PROD[(prod cheery-setter-27 / menu.fulala.cz)] -.READ ONLY import.-> DB
```

## Goals / Non-Goals

**Goals:**
- Real Comgate + Stripe behind the existing `PaymentProvider` seam, returning the same typed `Result`, with the caller contract (`capturePayment` idempotency + settlement outcome) unchanged.
- Webhook-driven settlement as the source of truth, signature-verified and idempotent, surviving a dropped client round-trip.
- Real `menu.fulala.cz` catalog as the single canonical source via a read-only, idempotent importer; `fulala.cz/menu` renders it.
- A live KDS + ops dashboard ("hot cue") driven by indexed, bounded queries.
- An executable verification suite (property + exhaustiveness + concurrency + fault injection) that gates merge.
- Architecture is production-real-money capable; **sandbox/test is the default** and the only mode this change exercises.

**Non-Goals:**
- Performing a production deploy or moving real money (separate, owner-authorized step).
- Storing or handling raw card data (PCI: hosted UI / redirect / PaymentIntents only — SAQ-A).
- Reworking the order machine, menu admin editors, or theme/TV display systems beyond what centralization requires.
- New loyalty, discounts, or multi-currency beyond CZK (Stripe currency is parameterized but only CZK is exercised).

## Decisions

### D1: Real capture moves to a Convex action; persistence stays in internal mutations
`payments.startPayment` becomes an **action** that (a) resolves the provider via the router, (b) calls `authorize`/`capture` (or creates a PaymentIntent / Comgate transaction), and (c) calls an **internal mutation** (`payments.recordAuthorized` / `recordCaptured` / `recordFailed`) to persist atomically. The stub stays runnable synchronously for local determinism (router returns it; the action awaits a resolved promise — no network). 
- **Why:** Convex mutations cannot `fetch`; actions can but are not transactional. Splitting keeps all DB writes in transactional mutations and all I/O in the action. 
- **Alternative considered:** keep everything in a mutation with a Convex HTTP-from-mutation shim — rejected: not supported and would couple I/O to the transaction.
- **Contract preserved:** `capturePayment` remains as the idempotent settlement entry the UI calls; for real providers it delegates to the action path. Idempotency stays keyed on `idempotencyKey` (= order id) via `payments.by_idempotency`.

### D2: Webhooks are the authoritative settlement signal
Add `convex/http.ts` exposing `POST /webhooks/comgate` and `POST /webhooks/stripe` as `httpAction`s. Each verifies the provider signature (Stripe `Stripe-Signature` HMAC; Comgate shared-secret/status re-fetch), then calls an internal `payments.applyProviderEvent` mutation that is idempotent on a **webhook idempotency key** (provider event id). On a capture event it advances the payment to `captured` and calls `applySettlement(order, 'paid')`.
- **Why:** the client can close the hosted page; only the provider's async callback is authoritative. This also makes capture resilient to lost responses.
- **Idempotency:** a new index `paymentEvents.by_event_key` (provider + eventId) makes duplicate deliveries a no-op.

### D3: Schema additions (additive, no destructive migration)
- `payments`: add `intentRef` (provider intent/transaction id, distinct from `externalRef` capture id) and keep `provider` widening to `'comgate' | 'stripe'`. Statuses already cover `requires_payment | processing | captured | failed | refunded | voided`.
- **NEW `paymentEvents`** (append-only audit): `paymentId?`, `orderId`, `provider`, `type` (authorize|capture|refund|void|webhook_received|webhook_rejected|reconcile), `fromStatus?`, `toStatus?`, `externalRef?`, `eventKey?` (webhook idempotency), `createdAt`. Indexes: `by_order`, `by_payment`, `by_event_key`.
- **Why:** every state change must be explainable (audit requirement) and webhooks must dedupe. Additive tables/fields mean no backfill risk on local data.

### D4: Provider routing policy
A small pure `lib/payments/router.ts: resolveProvider({ channel, currency, env })`. Default: no real keys → `stub`; QR/table dine-in + CZK → `comgate`; web online pre-order → `stripe`; explicit env override wins. The resolved provider name is stored on the `payments` row.
- **Why:** auditable, testable selection; graceful degradation; keeps "which provider" out of UI code.
- **Alternative:** hard-code per route — rejected: not auditable, leaks provider choice into the frontend.

### D5: PCI posture — hosted UI only (SAQ-A)
Stripe via **PaymentIntents + Stripe-hosted Elements/Checkout**; Comgate via its **hosted payment page redirect**. Our backend only ever sees references and amounts. No form on our domain captures PAN/CVV; no log or row may contain card data (asserted by a verification check that greps payloads/rows).

### D6: Sandbox/test by default; secrets via env only
`COMGATE_MERCHANT/SECRET/TEST`, `STRIPE_SECRET_KEY/STRIPE_WEBHOOK_SECRET`, all read from Convex env; absence ⇒ stub. A `PAYMENTS_LIVE` flag must be explicitly set (and is never set in this change) to leave sandbox. No keys committed; `.env` examples documented.

### D7: Catalog importer is read-only against the source
`scripts/import-catalog.mjs` reads the real catalog (from `menu.fulala.cz` public read API / a read-only `ConvexHttpClient` against `cheery-setter-27`) and writes only to local `:3210` via the existing idempotent seed path (match by `itemCode`). It emits a provenance manifest (`openspec/changes/production-ready-commerce/catalog-provenance.json`: source, timestamp, counts, importer version).
- **Why:** the owner's hard constraint — never mutate production. Read-only + local-write + idempotent match is the safe shape, mirroring the existing `seed-images.mjs` host-side pattern.
- **Alternative:** manual JSON paste — kept as fallback (proposal option) but the importer is preferred for fidelity and reproducibility.

### D8: Verification harness = property + exhaustiveness + concurrency + fault injection
- **Property tests** (`packages/domain`, `vitest` + `fast-check`): money conservation, VAT consistency, bill-split exactness over generated inputs.
- **Exhaustiveness** (domain): enumerate all (from,to) order-machine pairs; assert legality matches the machine.
- **Concurrency/fault harness** (`packages/backend/scripts/stress.mjs`): a Node driver using `ConvexHttpClient` against local `:3210` that fires N parallel `placeOrder`, `capturePayment` (same key), `transitionOrder` (same version), `openOnScan` (same code), and duplicate `applyProviderEvent` calls, then asserts: ≤1 order per idempotent submit, exactly one capture/settlement, one winner per version race, one session per table, one settlement per duplicated webhook. Fault modes via `simulate` + a faulty provider stub.
- **Why:** the owner's correctness bar is executable proof under contention, not review. Convex's single-writer-per-document + our `stateVersion`/idempotency are the mechanisms; the harness is the proof.
- **Gate:** one `pnpm verify:commerce` script; non-zero exit names the violated invariant.

### D9: Strangler centralization (completes prior changes)
Re-point each caller to the canonical contract and verify before deleting a shadow backend. Order: confirm `menu.getFullMenu`/`getTheme`/`getCustomerInfo`/`analytics.*` exist on canonical (the `centralize-menu-surface-backend` Phase 1 gap), re-bind `web-menu` reads, re-bind `/order/[tableCode]` + `/admin/orders`, then retire `apps/web-site/convex` and `apps/web-menu/convex`.

## Risks / Trade-offs

- **[Action ≠ transactional; an action could capture then fail to persist]** → persistence is a separate idempotent internal mutation keyed on `idempotencyKey`; the webhook + reconciliation repair converge any gap, so a captured charge always eventually settles its order. Verified by the timeout fault-injection scenario.
- **[Webhook spoofing]** → strict signature verification (Stripe HMAC; Comgate secret + server-side status re-fetch); unverified requests mutate nothing and are audited as `webhook_rejected`.
- **[Duplicate/replayed webhooks double-settle]** → `paymentEvents.by_event_key` idempotency; duplicate is a no-op. Covered by a concurrency scenario.
- **[Importing real catalog accidentally writes production]** → importer uses a read-only client/endpoint for the source and writes only to `:3210`; a guard asserts the write target host is local. Provenance manifest records what ran.
- **[Stripe Node SDK in Convex runtime]** → use Stripe via REST/`fetch` in an action (or the SDK under a Node action if needed); avoid runtime-incompatible APIs. Comgate is plain REST.
- **[Centralization blanks a surface]** → strangler: each caller migrated and browser-verified before any shadow backend deletion; reversible on local.
- **[Scale of board queries]** → KDS reads via `orders.by_status` index only over live states, never a full scan.

## Migration Plan

Phased, each phase independently verifiable on localhost; no deploy.
1. **Schema** — add `intentRef`, `paymentEvents` + indexes, widen `provider`. (Additive; `npx convex dev` picks up.)
2. **Provider seam v2** — `router.ts`; refactor `capturePayment` to delegate to a `startPayment` action + internal record mutations; stub still passes the existing contract check.
3. **Comgate adapter** + webhook route + signature verify; sandbox e2e via tunnel.
4. **Stripe adapter** (PaymentIntents) + webhook route + signature verify; test-mode e2e via tunnel.
5. **Reconciliation** repair function + scheduled/manual trigger.
6. **Catalog import** (read-only) + provenance; re-seed local; verify menu parity.
7. **order-operations** KDS + ops dashboard route(s).
8. **commerce-verification** suite (`fast-check` + stress driver) green as the gate.
9. **Centralization cutover** — re-point callers, retire shadow backends, `fulala.cz/menu` on canonical.

**Rollback:** all local + additive; revert by branch. No production state touched at any phase. Going live with real money is a deliberate later step (set provider keys + `PAYMENTS_LIVE`, deploy) explicitly out of scope here.

## Open Questions

- **Comgate API shape:** confirm the exact sandbox endpoints/params and signature/return-verification mechanism against current Comgate docs before coding the adapter (the proposal assumes hosted-page redirect + status re-fetch).
- **Webhook public URL in local dev:** which tunnel (the existing Cloudflare/named tunnel per local-dev notes) routes to the Convex `:3210` HTTP endpoint for sandbox callbacks?
- **Tip accounting:** is the tip part of the taxable total or a separate non-VAT line? (Affects `placeOrder`/capture amount and revenue stats.) Assume separate non-VAT add-on unless the owner says otherwise.
- **Provider routing default:** confirm Comgate-for-QR / Stripe-for-web split, or a single default provider for v1.
