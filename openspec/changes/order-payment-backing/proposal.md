## Why

The `/order` self-order surface (`self-order-experience`) lets a guest browse → cart → schedule → "pay". But the payment step today is best-effort: it *assumes* the guest can and will pay, and the kitchen ticket can fire before money is guaranteed. For a small restaurant doing pre-orders and micro-sales, that is a real loss vector — a guest pre-orders, the kitchen cooks, and the guest never shows or never pays.

The owner's directive (2026-06-17): **every order must be financially backed before the kitchen makes it, and it must be impossible to end up having cooked for an unpaid no-show — including for cash payers.** The chosen model is **rigorous: a card pre-authorization hold at confirmation, captured at pickup, with a no-show fee captured (or the hold released) if the guest never collects.** The experience should stay Bolt-style minimal — fewest possible decisions, ideally "just confirm."

This change makes the order's **financial backing the gate on kitchen-fire**, on the canonical backend, riding the existing Stripe seam (`startPayment` + webhook settlement, `production-ready-commerce`).

## What Changes

- **NEW** order-backing state machine: an order cannot reach `confirmed`/kitchen-fire until it holds an `authorized` payment (a successful card pre-auth) or an explicit owner override. Ordering stays server-authoritative; the kitchen board only shows backed tickets.
- **MODIFIED (payments)** the Stripe adapter gains **manual capture**: confirmation creates a PaymentIntent / Checkout Session with `capture_method = manual` (authorize, don't charge). Two new authoritative operations:
  - `capturePayment(orderId, amount?)` — capture at pickup (full, or a partial **no-show fee**).
  - `releaseAuthorization(orderId)` — cancel the hold (e.g. shop cancels, guest no longer charged).
  Both are idempotent and webhook-reconciled, same as settlement today.
- **NEW** no-show handling: a `no_show` order transition captures the configured no-show fee (a settings-driven amount/percent) from the held authorization, then closes the order. The hold's ~7-day card-auth expiry is the backstop; a scheduled job releases or captures expiring holds before they lapse.
- **MODIFIED (cash)** cash is treated as a **backed pre-payment, never an IOU**: the online path requires a real card authorization to fire the kitchen; "pay cash at pickup" is offered only where the hold still backs the meal (the hold is captured if they no-show, released when they pay cash on collection). No cash-only online ticket can fire unbacked.
- **NEW (UX)** the `/order` payment step is reframed around the hold: one clear "Confirm & hold" action (card / Apple Pay / Google Pay over the same manual-capture rail), explicit "you're not charged until pickup; no-show fee may apply" copy, minimal fields, success state. Respects `prefers-reduced-motion`.
- **NEW (settings)** `no-show-fee` config (amount in haléř or percent) read once by the backend, editable in admin.

## Capabilities

### Modified Capabilities
- `online-payments` (from `production-ready-commerce`): gains **authorize → capture/release** (manual capture) and **no-show-fee capture**; the provider seam is unchanged (only the adapter + two operations are added). Webhook remains the source of truth.
- `self-order` (from `self-order-experience`): kitchen-fire is **gated on a backed (authorized) payment**; the payment step becomes a hold-and-confirm flow.

## Impact

- **Code:** `packages/backend/convex`: `payments.ts` (`startPayment` manual-capture flag, `capturePayment`, `releaseAuthorization`, no-show-fee logic), `lib/payments/stripe.ts` (manual capture + capture/cancel calls + event normalization for `amount_capturable_updated`, `payment_intent.canceled`), `orders.ts` (backing gate on the order machine, `no_show` transition), `settings.ts` (`no-show-fee`), `http.ts` (new webhook events), a scheduled job for expiring holds. Frontend `apps/web-site` `/order` payment step.
- **Data:** Local/dev Convex only (`anonymous:anonymous-agent` on `:3210`). Stripe **test mode** (sandbox) drives it; no production deploy.
- **Deployment:** Localhost-only, same hard gate — no `vercel deploy` / `convex deploy`. Owner validates in-browser + with Stripe test cards.
- **Risk:** Bounded and additive — manual capture is a flag on the existing seam; capture/release/no-show are idempotent and webhook-reconciled; the backing gate only *restricts* kitchen-fire (fails safe — an unbacked order simply doesn't fire). Highest-care areas: hold-expiry job (must not double-capture) and the cash path (must never let an unbacked ticket through). All test-mode, reversible, verified before the owner gate.
- **Relationship:** Consumes `production-ready-commerce` (Stripe seam, webhook settlement) and `self-order-experience` (the order surface); realizes the owner's "no unpaid no-shows" requirement captured in memory `fulala-order-experience-vision`.

## Open questions

- No-show fee: flat amount vs. % of order vs. capped (owner to set the default).
- Hold expiry policy: auto-release vs. auto-capture-as-no-show at T-minus-N hours before the ~7-day auth lapse.
- Apple/Google Pay over manual-capture Checkout: confirm dynamic payment methods surface under `capture_method=manual` in CZ (Stripe supports it; verify in test mode).
