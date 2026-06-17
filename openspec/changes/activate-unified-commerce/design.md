# Design — activate-unified-commerce

> Localhost-only. Canonical backend = `packages/backend`. Money = integer haléř (`Cents`). VAT = 12% inclusive (single source). No production IO.

## Context

Three audited gaps (file:line evidence in the proposal) between "foundation built" and "owner can use it":

```mermaid
flowchart LR
    subgraph Phone["Guest phone"]
      Scan[Scan table QR]
    end
    subgraph App["apps/web-site /order/[code]"]
      Land[Resolve code]
      Sess[Open table session]
      Cart[Add items]
      Pay[Pay via QR - stub]
    end
    subgraph Backend["packages/backend (canonical Convex)"]
      QR[(qrCodes.ts)]
      TS[(tableSessions.ts)]
      ORD[(orders.ts)]
      PAY[(payments.ts + lib/payments)]
      MENU[(menu.ts + media blobs)]
    end
    subgraph Staff["/admin"]
      Board[Order board: paid/unpaid]
    end

    Scan --> Land --> QR
    QR -->|active?| Sess --> TS
    Sess --> Cart --> MENU
    Cart --> ORD
    Pay --> PAY
    PAY -->|captured| ORD
    ORD --> Board

    style QR stroke:#d33,stroke-width:2px
    style TS stroke:#d33,stroke-width:2px
    style PAY stroke:#d33,stroke-width:2px
    style MENU stroke:#e80,stroke-width:2px
```

Red = missing on canonical backend today (must be created). Orange = exists but returns blank (seed/wiring fix).

## Decisions

### D1 — Port the transitional QR module, don't reinvent it
`apps/web-site/convex/qrCodes.ts` is a complete, proven 274-line implementation. We **port** it to `packages/backend/convex/qrCodes.ts`, adapting to the canonical schema (`tables.code` exists; `qrCodes` has `rotatedAt`). We do **not** rewrite from scratch — lower risk, faster, and it already matches the spec's verbs. Two corrections during the port:
- **Rotation preserves scan history.** Transitional `regenerate` resets `scansCount` to 0; the spec (`qr-provisioning`) says rotation invalidates the old code but **retains** historical scan count. Canonical rotation sets `rotatedAt`, issues a new `code`, and carries `scansCount` forward.
- **Scan validation gates through sessions** (see D2), not just an `isActive` throw.

### D2 — Implement the missing table-session lifecycle (the real security gap)
`tableSessions` is the spec's core security primitive and is unimplemented everywhere. New `packages/backend/convex/tableSessions.ts` drives the **existing** `@fulala/domain tableSessionMachine` (`idle → active → closed`, idempotent re-scan via `sessionVersion`):
- `openOnScan(code)` — validate the code is active (else refuse), then find-or-create the **active** session for the bound table. Idempotent: re-scanning the same active code returns the same session (F5 guarantee), never a second tab.
- `getActiveSession(tableId)` / `closeSession(sessionId)` — lifecycle + staff close.
- **Order binding:** `orders.createOrder` gains a required `sessionId` for dine-in source; the order page calls `openOnScan` first and attributes items to that session's table only. An order cannot be created against an `idle`/`closed` session.

This is the change that makes "scan opens a table-scoped session" and "inactive/rotated code cannot order" true, not just spec'd.

### D3 — Payments: provider-agnostic interface + deterministic localhost stub
New `packages/backend/convex/lib/payments/`:
- `provider.ts` — the interface: `authorize(intent) → AuthResult`, `capture(ref) → CaptureResult`, `refund(ref) → RefundResult`, all returning **typed discriminated results** (`{ ok: true, ... } | { ok: false, error: PaymentError }`), never opaque throws. This is the single seam the spec requires.
- `stub.ts` — deterministic localhost provider: authorize/capture/refund succeed synchronously with a derived `externalRef`; a reserved test amount (or `?fail` intent flag) yields a typed `declined` for the failure-path scenario. No network, no credentials.
- Effect.ts is **optional and isolated** to this edge — the stub doesn't need it; the interface is shaped so a real Effect.ts adapter can drop in later without touching callers. Keeps this change dependency-light.

New `packages/backend/convex/payments.ts`:
- `capturePayment({ orderId, method, idempotencyKey })` — for `method='paid'` (pay-via-QR): look up by `by_idempotency`; if a captured payment exists, **return it unchanged** (idempotent no-op). Otherwise create `requires_payment` → provider.authorize → provider.capture → write `captured` → set order `settled` + `settlement` via an internal step. For `method='pay-at-counter'`: record the deferred settlement choice without a capture.
- `getPaymentForOrder(orderId)` — drives the dashboard paid/unpaid view.

### D4 — Capture drives the existing settlement gate; `settleOrder` stops being a public shortcut
`@fulala/domain orderMachine` already gates completion on `settled`. We keep that contract. `payments.capturePayment` becomes the **only** path that sets `settled=true` for online payments; the standalone public `settleOrder` is demoted to an internal mutation used by capture (and by the explicit pay-at-counter choice). No new domain machine — settlement stays a boolean the payment layer owns, which is the minimal correct model and avoids re-litigating Phase 1.

### D5 — Menu images: close F2 by attaching blobs in seed
Root cause of blank images: seed sets `imageUrl` string but never `mediaId`, and `resolveMediaUrl` only resolves `mediaId`. Fix in `seed.ts`: read the static files under `apps/web-menu/static/images` (or repo `/images`), `ctx.storage.store` each as a blob, insert a `media` row, and set the item's `mediaId`. Idempotent: skip if the item already has a `mediaId`. No deployment URLs are ever persisted — only storage IDs, resolved to signed URLs on read (existing `resolveMediaUrl`). This is localhost seed data, not the legacy import (that's Phase 2.5, out of scope here).

### D6 — Re-point apps and retire the transitional menu query
Both `.env.local` files point `PUBLIC_CONVEX_URL`/`VITE_CONVEX_URL` at the canonical deployment. web-site's legacy `convex/menu.ts` (filters on nonexistent `category` field) is retired; web-site reads menu via the same `api.menu.*` contract the menu app uses (or via the embedded menu-app iframe, unchanged). Re-point is the highest-blast-radius step, so it is gated: the canonical deployment must be seeded (incl. blobs) and contract-green **before** the apps flip.

## Risks / tradeoffs

- **Re-point blanks both apps if canonical isn't seeded** → sequence enforced: seed + blob attach + contract check green *before* env flip; verify each app on localhost immediately after.
- **Seed touching storage** is the only write that isn't pure data → idempotent, localhost storage only, reversible by re-seed.
- **Stub ≠ real gateway** → explicitly the point for this change; the provider interface (D3) is the seam that keeps the real integration (out of scope, owner-approved later) a drop-in.
- **Porting carries any latent transitional bugs** → mitigated by the rotation/scan-history correction (D1) and by upgrading the contract check (D4) and adding session/payment unit tests.

## Migration / sequencing
Strangler-safe order: (1) menu blobs + seed, (2) qrCodes + tableSessions on canonical, (3) payments stub + capture, (4) upgrade contract check, (5) re-point apps + wire UI, (6) retire transitional modules, (7) owner localhost validation gate. Each step verified before the next.
