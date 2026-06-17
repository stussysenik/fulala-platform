## Why

The commerce spine exists and is contract-verified on the canonical backend — `placeOrder`, the XState order lifecycle with `stateVersion` optimistic concurrency, QR + table sessions, and a deterministic **stub** payment provider — but three things stand between that and a system the owner can take real money through and trust at scale:

1. **Payments are a stub.** There is a clean provider seam and idempotent `capturePayment`, but no real gateway. The business needs **Comgate** (Czech-native card + wallets, CZK) and **Stripe** (global, online pre-orders) wired behind that seam, with webhook-driven reconciliation as the settlement source of truth.
2. **The catalog is placeholder, and the menu lives on two backends.** The seed is 17 invented items; the **real menu lives in the production Convex deployment / `menu.fulala.cz`** and must become the single canonical catalog so that `fulala.cz/menu` *is* the menu — without ever mutating production data.
3. **Correctness is asserted, not proven.** Concurrency safety (double-submit, double-capture, parallel scans, lost updates, stale-version writes) rests on code review, not an executable proof. The owner's bar is explicit: *OCaml-level — the money and processing logic cannot fail, and this codebase will scale.* That demands an executable invariant + concurrency + fault-injection suite, not more manual checks.

This change is the **production-readiness capstone**: real dual-provider payments, the real catalog on one backend, a live operations/kitchen visualization, and a verification harness that proves the financial and state invariants hold under parallel load. It is built to be production-deployable (real money) but ships **sandbox/test by default** — the local-only constraint stays until the owner explicitly authorizes a deploy.

## What Changes

- **NEW `payment-providers` capability** — real **Comgate** and **Stripe** adapters implementing the existing `PaymentProvider` seam (`packages/backend/convex/lib/payments/`). Each supports authorize → capture (or hosted-redirect/intent), refund, and void, returns the typed `Result` contract (never an opaque throw), and is selected per-order by a routing policy (currency/channel/availability). **No card data touches our servers** (hosted fields / redirect / payment intents only — PCI SAQ-A posture).
- **NEW webhook reconciliation** — provider webhooks (Comgate status callback, Stripe events) are the **authoritative settlement signal**. A signature-verified HTTP action records/upgrades the payment and settles the order idempotently, independent of the client round-trip; a reconciliation job repairs any order whose payment state drifts from the provider.
- **NEW `order-operations` capability ("hot cue")** — a real-time **kitchen-display (KDS)** and **ops dashboard**: live order tiles by lifecycle state, age/SLA cues, scheduled-pre-order lane, payment/settlement status, and one-tap legal transitions driven by `transitionOrder` with `stateVersion` (no illegal or lost-update moves). Includes throughput/revenue visualization.
- **NEW `menu-catalog` capability** — a **read-only import** of the real catalog from the production deployment / `menu.fulala.cz` into the canonical backend as a versioned, idempotent seed (prices in haléř, options, tiers, images, allergens), with documented provenance and a deterministic re-runnable importer. Production data is **never written**.
- **NEW `commerce-verification` capability** — an executable correctness suite: domain **property-based tests** (money conservation, VAT, totals, bill-split), **state-machine exhaustiveness** (every illegal transition rejected), and a **concurrency/fault-injection harness** that drives the live local backend with parallel actors (double-submit, double-capture, duplicate webhook, parallel QR scans, racing transitions, provider timeout/decline) and asserts the invariants.
- **MODIFIED `online-payments`** (from `activate-unified-commerce`) — `capturePayment` becomes **provider-routed** rather than stub-only; gains async settlement via webhook, refund/void surfaces, and a payment-intent lifecycle while preserving idempotency on `idempotencyKey`.
- **MODIFIED `self-order`** (from `self-order-experience`) — the payment step's "Pay online" drives the **real provider** (sandbox by default); the **pay-via-QR** flow completes scan → order → real(test) capture → settled. Typed provider failures surface without losing the cart and without double-charging.
- **Single backend cutover** — completes the centralization (`centralize-menu-surface-backend`, `activate-unified-commerce` Phase E): both apps become thin clients of `packages/backend`; the two shadow backends (`apps/web-site/convex`, `apps/web-menu/convex`) are retired once every caller is migrated and verified. `fulala.cz/menu` renders the canonical catalog.

## Capabilities

### New Capabilities
- `payment-providers`: Real Comgate + Stripe adapters behind the `PaymentProvider` seam — authorize/capture/refund/void with a typed `Result`, per-order provider routing, signature-verified webhook reconciliation as settlement source of truth, idempotent and PCI-SAQ-A safe.
- `order-operations`: Real-time KDS + ops dashboard — live order tiles by state with age/SLA and settlement cues, scheduled-pre-order lane, one-tap legal `stateVersion`-guarded transitions, throughput/revenue visualization.
- `menu-catalog`: The real `menu.fulala.cz` catalog as the single canonical source via a read-only, idempotent, provenance-documented importer; `fulala.cz/menu` renders it; production data is never mutated.
- `commerce-verification`: Executable proof of financial + state-machine + concurrency invariants — property-based domain tests, exhaustive illegal-transition rejection, and a parallel/fault-injection stress harness against the live local backend.

### Modified Capabilities
- `online-payments` (from `activate-unified-commerce`): `capturePayment` becomes provider-routed with webhook-driven async settlement and refund/void; idempotency contract preserved.
- `self-order` (from `self-order-experience`): the payment step drives a real provider (sandbox by default); pay-via-QR completes end-to-end with typed failure handling and no double-charge.

## Impact

- **Backend (`packages/backend/convex`):** `lib/payments/comgate.ts`, `lib/payments/stripe.ts`, `lib/payments/router.ts` (provider selection), `lib/payments/webhook.ts` + an `http.ts` webhook endpoint; `payments.ts` (provider routing, intent lifecycle, refund/void, reconciliation); `schema.ts` (`payments` gains `provider`/`intentRef`/`status` breadth, a `paymentEvents` audit table, webhook idempotency index); `seed.ts` / new `scripts/import-catalog.mjs` (read-only catalog import); `orders.ts` (`listBoard` enrichment for KDS).
- **Apps:** `web-site` order/payment surfaces wired to the real provider (sandbox); new KDS/ops route(s); both apps repointed to canonical; `fulala.cz/menu` serves canonical. Shadow backends retired.
- **Verification:** new test packages — `packages/domain` property tests; a `packages/backend` concurrency/fault-injection harness driving the live local deployment; CI-style local script.
- **Dependencies:** `stripe` SDK; Comgate via REST (no heavy SDK); signature-verification utilities; a property-testing lib (e.g. `fast-check`).
- **Secrets/config:** provider keys + webhook secrets via env only; **sandbox/test keys by default**; production keys gated behind explicit owner authorization. No keys committed.
- **Data:** Local/dev Convex (`anonymous:anonymous-agent` on `:3210`) for all build/test. The production deployment (`cheery-setter-27`) and `menu.fulala.cz` are **read-only sources** for the catalog import — never written.
- **Deployment:** Localhost-only build/verify; no `vercel deploy` / `convex deploy` without explicit owner go-ahead. Real-money go-live is a separate, owner-authorized step the architecture supports but this change does not perform.
- **Risk:** Money and webhooks are the high-risk surfaces — mitigated by the typed `Result` (no opaque failures), webhook signature verification + idempotency, the reconciliation repair path, and the `commerce-verification` harness as the merge gate. Catalog import is read-only and reversible. Centralization is a strangler — each caller migrated and verified before a shadow backend is deleted.
- **Relationship:** Consumes and completes `activate-unified-commerce` (Phase E + payments), `self-order-experience` (payment step), and `centralize-menu-surface-backend` (single backend); advances `establish-unified-platform` Phases 5/6/7/9.
