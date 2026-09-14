# Decision Ledger

Every non-trivial decision lives here. Status is `proposed | contested | agreed`.
**Only the user promotes to `agreed`.** A veto flips a decision to `contested` and reverts
dependent artifact text the same turn. Confidence is Claude's, 0–1, and is not a decision.

Read this before proposing anything. A settled question is re-read, never re-derived.

---

## Platform & deployment

**D1 — One centralized Convex backend is the design; the current split is drift.**
`agreed` · user · 2026-07-06
Intent is a single backend as the source of truth, the way the root `.env.local` is a single
source for Stripe keys. The present web-menu / web-site / prod separation is drift to
consolidate, never the architecture. Canonical map: [`DEPLOYMENTS.md`](DEPLOYMENTS.md).

**D2 — No self-hosting. Vercel for apps, Convex Cloud for the backend, Hetzner for DNS only.**
`agreed` · user · 2026-07-05
The Hetzner token is Cloud, not DNS — a self-host path would buy operations work and no
product.

**D3 — `.env.local` is committed to git, AES-encrypted via git-crypt.**
`agreed` · user · 2026-07-07
Unlock key lives at `~/fulala-gitcrypt.key`, outside the repo. A new machine runs
`git-crypt unlock`. Plaintext secrets are never committed and never printed to a transcript.

**D4 — Cutover re-points the existing Vercel projects at the monorepo; it does not create new ones.**
`agreed` · user · 2026-07-06
`fulala-live-menu` and `fulala-public` keep their history and domains. The CLI-orphaned
`web-menu` / `web-site` projects get deleted.

---

## Ordering — data & money

**D5 — Order history is a hash-chained ledger; state is the fold of the ledger.**
`agreed` · user · 2026-07 · confidence 0.9
Global single chain in `orderLedger` with a singleton `ledgerHead`; the pure core is
`src/lib/domain/ledger.ts`. History is a read, never a second table.

**D6 — History is human-first, like Google Docs version history.**
`agreed` · user · 2026-07
Readable summaries per event on top; the hash chain underneath for anyone who wants proof.

**D7 — Pricing is server-authoritative. The client sends ids and quantities only.**
`agreed` · user · 2026-08-01 (landed in `dff8d94`) · confidence 1.0
A client-supplied amount is never trusted or stored. This is the rule the whole money model
rests on.

**D8 — Role-gated mutations, enforced server-side.**
`agreed` · user · 2026-08-01 (landed in `dff8d94`)
`owner | manager | waiter | kitchen`. UI gating is a convenience, never the enforcement.

**D9 — Stripe is the first tender; pay-at-table shipped code-complete and inert.**
`agreed` · user · 2026-07 · confidence 0.9
Node action `payments.createPaymentIntent`, signature-verified `/stripe/webhook`, idempotent
`paymentState.markPaid`. Activation is a `PROVISION` sitting, not code.

---

## Ordering — the model

**D10 — Four order types, three tenders, one spine. An order type is how an order enters; a tender is how it is paid.**
`proposed` · Claude · 2026-08-01 · confidence 0.85
Order types: `dine_in`, `preorder`, `delivery`, `retail`. Tenders: `stripe`, `qerko`,
`cash`. They are independent axes. See [`CANON.md`](CANON.md). The alternative — modelling
each combination as its own flow — multiplies the lifecycle by the payment rails and is
how the command center fragments.
**Build evidence 2026-08-01:** all four types walk one lifecycle and settle through one `orderPayments` table on `fleet-corgi-5` (`verify-lifecycle` 55/55, `verify-payments` 17/17). Ready to promote — O5.

**D11 — The field is `orderType`; the word "channel" is not reused.**
`proposed` · Claude · 2026-08-01 · confidence 0.9
`customerOrders.channel` already means `main | special`, the daily-number sequence.
Overloading it would break the single-bare-word grep test on both concepts at once.
**Build evidence 2026-08-01:** `orderType` and `channel` coexist untouched through the backfill of all 16 rows; the daily-number sequence still keys on `channel`.

**D12 — Qerko is a tender, not an order type.**
`proposed` · Claude · 2026-08-01 · confidence 0.8
A guest paying dine-in through Qerko is on the same order, in the same lane, in the same
state as one paying by card or cash. Nothing in the kitchen, on the board, or in the
ledger branches on tender.

**D13 — Takeaway is a `fulfilment` flag (`eat_in | takeaway`), not a fifth order type.**
`proposed` · Claude · 2026-08-01 · confidence 0.75
`dine_in` and `preorder` can both be collected at the counter. Making it an order type
would duplicate two flows to express one boolean.
**Build evidence 2026-08-01:** `FORCED_FULFILMENT` makes delivery/retail `takeaway` server-side and refuses a delivery asked to be eaten in — one boolean, no extra flow.

**D14 — `retail` (frozen dumplings) is stock-limited, not prep-limited.**
`proposed` · Claude · 2026-08-01 · confidence 0.8
No kitchen ticket; a pick ticket. It needs a stock count per SKU, which no other order
type needs. That is why it is its own order type rather than a menu category.
**Amended 2026-08-01:** the *prep* half is built — `SKIPPED_STATES.retail = ['preparing']`, proven unreachable on `fleet-corgi-5`. The *stock* half is not: no table counts SKUs, so `assertCapacity` today enforces only the shared 86'd-item rule. The stock count lands there with `open-retail-freezer`.

**D15 — Every order carries `dueAt`; the board sorts by it.**
`proposed` · Claude · 2026-08-01 · confidence 0.85
`dine_in` is due now, `preorder` at its slot, `delivery` at slot minus travel, `retail` at
collection. Without an explicit due time the kitchen cannot hold a preorder, and holding
is the whole point of preorder.
**Build evidence 2026-08-01:** `dueAt` is required on every row and the board holds a preorder due in 6h while showing one due in 10min.

**D15a — Order of work: spine → command center → qerko → preorder → retail → delivery.**
`proposed` · Claude · 2026-08-01 · confidence 0.7
The spine (`establish-order-types`) is first because every other change depends on its
fields. The command center is second because it is where all four types become visible and
workable; building an order type before the board that works it ships a demo. Delivery is
last: a courier and a travel-time promise are the most operational surface area for the
least immediate revenue.

---

## Build constraints

**D16 — The ordering system is a showcase of native Svelte.**
`agreed` · user · 2026-08-01
Svelte 5 runes for state, SvelteKit for routing and forms, platform CSS and platform
elements for everything else. A new runtime dependency requires an entry here naming the
native thing it beat and why. Progressive enhancement is real: ordering actions work as
form posts before JS improves them.

**D17 — Trilingual (cs / en / zh) is a correctness property, not a feature.**
`agreed` · user · 2026-07
A guest-facing string with no translation is a bug.

**D18 — `/tv-*` surfaces are signage on vertically-mounted webOS screens.**
`agreed` · user · 2026-07
No cursor, no dimming, no interaction. An output device, and the priority surface.

---

## Identity & access

**D19 — Staff identity is Convex Auth with the Google provider; the existing PBKDF2 password login stays as the fallback.**
`agreed` · user · 2026-08-01
Chosen over Clerk. What Convex Auth beat it on: staff identity and the `role` column stay
in our own `users` table (so `requireRole` keeps working unchanged), there is no new paid
tier, and no third party holds the restaurant's staff list. What we give up: Clerk's SOC 2
Type II report — we own the OAuth app config and the evidence instead. The password path is
not deleted: a cash desk with no internet identity provider still needs a way in.
Per D16 this is the required entry for the `@convex-dev/auth` runtime dependency.

**D20 — Nobody types a password chosen by a human; a superadmin issues them.**
`proposed` · Claude · 2026-08-01 · confidence 0.8
Staff credentials are generated (high-entropy, one-time, shown once at issue), stored only
as a PBKDF2 hash, and every issue / rotation / revocation is an append-only auth-ledger
event naming the actor. `README.md` points at the mechanism without ever containing a
credential. The existing `convex/auth.ts` already does PBKDF2-SHA256 with a per-user salt
and constant-time compare, so this is a provisioning path on top of real hashing, not a fix
to a leak.

**D21 — Login is throttled per email with a doubling lockout, and every failure answers identically.**
`proposed` · Claude · 2026-08-01 · confidence 0.9
Five free failures, then each further failure locks that email for a window that doubles from
30s to a 15-minute cap; a streak with an hour of quiet is forgotten and a correct password
clears it. The windows are computed by the pure `src/lib/domain/loginThrottle.ts` (9 tests,
proven red with the throttle disabled) and stored in `loginAttempts`. A disabled account now
returns "Invalid email or password" like a missing one — the old "Account is disabled" told an
attacker which emails were real.

**D22 — Voiding an order and taking cash are manager-tier; the waiter's board is service only.**
`proposed` · Claude · 2026-08-01 · confidence 0.85
A waiter moves food (`kds:advance`, `kds:complete`) and cannot void an order or settle it —
both are money events, so `orders:cancelOrder` moved from `WAITER_PLUS` to `MANAGER_PLUS`
(it had no caller in the repo, so no role lost a working button) and `paymentState:markCashPaid`
stays `MANAGER_PLUS`. `orders:boardQuery` moved from `KITCHEN_PLUS` to `WAITER_PLUS`: the
command center is a service surface and the kitchen's surface is `/admin/board`, so stripping
the client redirect out now yields nothing. The four tiers are defined once, in the pure
`src/lib/domain/staffActions.ts`, and re-exported by `convex/auth.ts` — the board's
`legalActions` and the server's `requireRole` cannot disagree about who may cancel.
Proven by `scripts/verify-actions.mjs` 29/29 on `fleet-corgi-5`.

**D23 — The command center is not built for a no-JavaScript staff member, because there cannot be one.**
`proposed` · Claude · 2026-08-01 · confidence 0.8
`build-command-center` task 4.3 asked for SvelteKit form actions so every board action works
before JS. It is not built. The admin layout is `ssr = false` and the login page needs JS to
call `auth:login`, so a staff member without JS can never sign in, never reach `/admin`, and
never post the form — the unenhanced path would be scaffolding for a user who cannot exist.
Board actions are role-gated Convex mutations with an optimistic override that reconciles
against the live query. **This narrows CLAUDE.md's progressive-enhancement law to where it
bites: the GUEST ordering path**, which is public, SSR'd, and must work as a plain form post.
If the admin surface is ever made server-rendered with a cookie session, this decision is the
thing to reopen.

---

## Backend — local dev vs production

**D24 — Hybrid backend: Drizzle + Turso for dev, Convex for production.**
`agreed` · Claude · 2026-08-01 · amended 2026-06-28 — implemented in openspec unified-app.
Driver swap (better-sqlite3 → @libsql/client) verified against local libsql file;
Turso cloud drops in via TURSO_DATABASE_URL when auth is available.
**Amended 2026-09-11 · user: Turso replaces SQLite as the dev backend — all-in, no local SQLite.**
The development bottleneck is not Convex's speed — it is the inability to work on data
features in isolation. `convex deploys` to a cloud deployment, so iterating against Convex
mutates shared state, burns the team-shared free-tier (see `convex-free-tier-burn`), and
data-feature development feels dangerous. Every isolated dev URL is also a separate Convex
project with its own free-tier limits. The fix: a dev backend (Drizzle ORM + Turso) that is
shareable across devices and costs nothing in Convex quota, with Convex staying production-only.

- **Dev:** Drizzle + Turso (libsql driver). One schema, shareable URL — a dev backend any
  device hits without standing up a Convex project, zero Convex free-tier burn. Seed, wipe,
  iterate — zero consequences. Two developers work on conflicting data features without
  stepping on each other. **No local SQLite:** Turso is the default dev target. (The libsql
  driver can point at a local file for fully offline single-device work, but that is not the
  default and is not a second backend to maintain.)
- **Production:** Convex stays. Realtime subscriptions, optimistic updates, managed infra —
  the things guests and staff depend on. The production data path is protected.
- **Shared:** the pure domain layer (`src/lib/domain/`) — state machines, ledger, pricing,
  capacity — is backend-agnostic. Dev exercises the same logic that Convex runs.
- **No transpiler.** Drizzle and Convex are different computational models (relational vs
  document); a code generator between them would be a rewrite engine, not a transpiler, and
  would cost more than it saves. Data features are written locally, then the Convex
  production equivalents are written by hand.
- **No dual-system toggle in production.** Production is Convex, period. The hybrid is a
  development strategy, not a runtime switch. A guest never hits Drizzle.

**D25 — Three apps consolidate into one unified `apps/web`, served by `fulala-platform`.**
`proposed` · Claude · 2026-09-14 · confidence 0.85
`apps/web-menu`, `apps/web-site`, and `apps/web` become a single deployable: `apps/web`
(the unified SvelteKit app), served by the `fulala-platform` Vercel project. It ends up
owning both `menu.fulala.cz` and `fulala.cz`. The two legacy apps run in parallel until
each of their routes is proven in the unified app, then are archived (`git mv` to
`apps/_archive/`) — never deleted, history intact. Production Convex (`cheery-setter-27`)
stays live throughout; `menu.fulala.cz/tv-info`, `/tv-dumplings`, `/tv-noodles` have active
customers now. Migration is gradual, route-group by route-group, proven on a preview
before any domain moves. State-lib standard (effect / xstate / rxjs) is adopted as code
is touched, no blanket refactor. Full plan: [`transition-plan.md`](transition-plan.md).
The alternative — keeping three long-lived apps — keeps the split Convex deployments and
the duplicated shell/nav/auth code that the consolidation exists to remove.

Enforcement:
- A data feature is prototyped against Turso before it touches Convex.
- No direct Convex experimentation for schema changes or new data models — prove it on Turso first.
- Convex mutations in production are written only after the domain logic is tested against Turso.
- The `@convex-dev/auth` and Convex realtime layers are never replaced in production.

## Open — routed to a sitting

| # | Open question | Sitting | Since |
|---|---|---|---|
| O1 | Phone scans a real QR → orders → appears on board, receipt, tracker | `DEVICE` | 2026-07 |
| O2 | webOS TV run: no dim, no cursor | `DEVICE` | 2026-07 |
| O3 | Stripe live keys + webhook endpoint, to make D9 active | `PROVISION` | 2026-07 |
| O4 | Qerko merchant account and API access — does it exist yet? | `PROVISION` | 2026-08-01 |
| O5 | Promote or veto D10–D15 (the channel model) | `DECIDE` | 2026-08-01 |
| O6 | Preorder lead time and slot granularity — how far ahead, what interval? | `DECIDE` | 2026-08-01 |
| O7 | Refund and cancellation policy per channel | `DECIDE` | 2026-08-01 |
| O8 | Delivery: own courier or a platform? Radius and fee? | `DECIDE` | 2026-08-01 |
| O9 | ~~Promote D24~~ — **agreed** 2026-06-28; openspec implemented | `DONE` | 2026-08-15 |
| O10 | Promote or veto D25 (three-apps consolidation) | `DECIDE` | 2026-09-14 |
| O11 | ~~Turso cloud DB setup~~ — **done** 2026-09-14: `fulala-dev` created, seeded, credentials in `.env.local` | `DONE` | 2026-09-14 |
