# Design — launch-four-role-ordering

## Context

`apps/web-menu` (Convex `dev:fleet-corgi-5`) is canonical and feature-complete for
ordering, KDS, payments, and TV displays. The work here is to make it *production-safe*
(authorization), *singular* (fold web-site in), and *commercially complete* (refunds,
cash). Stack stays Convex-native — no Temporal (use `ctx.scheduler`/crons/`@convex-dev/workflow`),
no tRPC (Convex functions are the typed reactive RPC).

## Decisions

### D1 — web-menu is the platform; web-site becomes marketing + CMS
Consolidation is **by retirement, not rewrite** for duplicated surfaces. web-menu already
owns orders/tables/QR/menu/board, so web-site's commerce admin and guest `/order/[tableCode]`
are deleted, not re-pointed. web-site keeps only its unique surfaces — public marketing,
gallery, story, reservations — reading canonical `fleet-corgi-5`. This is the minimal path
to one source of truth and avoids maintaining two commerce admins.
- Old `fulala-platform-site` (`:3214`) stays alive/untouched as a recoverable snapshot
  until both apps are verified green on canonical (data migrated by **copy**, never move).

### D2 — Customer is a principal, not a role
The four "roles" are not one enum. **Customer** is an anonymous principal (QR-token /
localStorage `sessionId`, no login) — keep it as-is. Only staff principals carry an
enforced role. Role enum becomes **`owner | manager | waiter | kitchen`** (existing
`staff` rows migrate to `waiter`). Permission matrix:

| Capability | customer | waiter | kitchen | manager | owner |
|---|---|---|---|---|---|
| Place/own a guest order (own session) | ✓ | — | — | — | — |
| Staff order entry / edit any table | — | ✓ | — | ✓ | ✓ |
| Advance KDS ticket (preparing→ready→served) | — | ✓ | ✓ | ✓ | ✓ |
| View KDS board | — | ✓ | ✓ | ✓ | ✓ |
| Cancel order | — | ✓ | — | ✓ | ✓ |
| Take/refund payment | — | — | — | ✓ | ✓ |
| Edit menu / tables / QR / displays | — | — | — | ✓ | ✓ |
| Manage users/roles | — | — | — | — | ✓ |

Enforcement reuses the existing `adminSessions` token: a `requireRole(ctx, [...])` helper
resolves the session → user → role and throws on mismatch; every mutating function calls
it. SvelteKit `/admin/+layout` guards the routes (redirect unauth → login; redirect
`kitchen` → `/admin/board`).

### D3 — Reconcile the lifecycle without a risky schema rewrite
The day before launch we do **not** rewrite `customerOrders`. The `orderLedger` remains
source of truth; `(status, kdsStatus)` is its projection. We:
- Add `"cancelled"` as a terminal projection + a `cancelOrder(orderId, reason)` mutation
  (allowed from active/submitted/preparing/ready), appending a ledger event.
- Enforce `ALLOWED_TRANSITIONS` from `orderStateMachine.ts` inside `submitOrder`,
  `kds.advance`, `kds.complete` (reject illegal transitions instead of blind patches).
- Align the client machine's terminal naming to the server (`served`/`completed`) so the
  two stop disagreeing. No table reshape; reversible.

### D4 — Payment model: method + context, refund as ledgered action
- Add `paymentMethod: "card" | "cash" | "pending"` and `payContext: "qr" | "counter"`
  to the order. `cash`/`counter` skips the PaymentIntent flow; staff marks paid.
- `refundOrder(orderId, reason)` is a manager/owner Convex **action** calling Stripe
  refund, then an idempotent internal mutation sets `paymentStatus: "refunded"` + ledger
  event (mirrors the existing webhook→`markPaid` pattern; refund is the single source of
  truth, not client-trusted).

### D5 — No Lit (this change)
The visual TV editor exists in Svelte and is production-ready. Rebuilding it in Lit is a
1,235-line rewrite with zero new capability — excluded by the essentialist axiom. An
embeddable `<tv-display>` web component is the only Lit work that would add value, and it
is out of scope here.

### D6 — "Show histories / different states" via platform-native layers
No bespoke versioning system. Recoverable states come from: (a) **Vercel preview
deployments** — every git push gets its own immutable URL, `main` → prod; (b) the app's
existing **`displayVersions`** (publish history + restore) and **`orderLedger`**
(append-only order provenance). Past git states stay deployable; past display/order
states stay queryable. This is the durable form of the README "present/past/future" note.

### D7 — Deploy target is new and isolated
Promote `fulala-platform-menu` to a Convex prod deployment; new Vercel project
`fulala-platform` (team `senik`). The live `fulala-public`/`fulala-live-menu` projects and
their deployments (`cheery-setter-27`, `jovial-perch-285`) are never written to.

## Risks
- **Auth guards breaking existing flows** — guest (no-auth) order path must stay open;
  only staff/admin mutations get guards. Verify the guest loop after each guard batch.
- **Retiring web-site pages that something links to** — grep for inbound links before delete.
- **Cutover data loss** — migrate by export→import (copy); keep `:3214` until verified.
