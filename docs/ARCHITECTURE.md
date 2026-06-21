# Fulala Unified Hospitality Platform — Master Architecture

> Synthesis of five code-grounded layer designs (Presentation, State, Data, Storage, Sync) for the OpenSpec change `establish-unified-platform`. This is the "how it actually works" companion to `openspec/changes/establish-unified-platform/design.md`. **Localhost-first; production untouched until a separate approved phase.**

## 0. One-paragraph mental model

Two SvelteKit + Convex apps converge onto **one Convex backend** (the source of truth) wrapped by **one pure-TypeScript domain core** (`@fulala/domain`). Convex's reactive queries are the realtime nervous system: a guest scans a table QR → a table-scoped session opens → orders flow through **one XState lifecycle** → the kitchen board and the guest's status view update live off the same documents → payment settles through an **Effect.ts** typed IO edge with idempotent capture. The web is one client; a future Swift/Flutter/Capacitor client calls the same Convex functions and reuses the same domain machines. Money is always integer haléř (`Cents`); VAT is one config value (12% default, inclusive).

```mermaid
flowchart TD
    subgraph Clients [Presentation — thin, logic-free]
        WS[apps/web-site<br/>marketing + guest ordering, SSR/SEO]
        WM[apps/web-menu<br/>menu builder + TV display]
        CC[apps/control-center<br/>KDS · tables/QR · staff POS]
        NX[future native<br/>Swift / Flutter / Capacitor]
    end
    subgraph Shared [packages — headless core]
        DOM["@fulala/domain<br/>XState machines + pure pricing/VAT/validation"]
        UI["@fulala/ui<br/>shared Svelte components"]
        CFG["@fulala/config<br/>tsconfig · uno.config · lint"]
    end
    subgraph Backend [packages/backend — ONE Convex]
        Q[reactive queries]
        M[mutations<br/>authoritative: assertTransition + recompute]
        A[actions<br/>Effect.ts IO edges]
        DB[(documents + _storage)]
        H[/webhooks/:provider httpAction/]
    end
    WS & WM & CC --> DOM
    WS & WM & CC --> UI
    NX -.same Convex API + ported domain.-> Q
    WS & WM & CC -->|HTTP+WS| Q
    WS & WM & CC -->|mutations| M
    DOM --> M
    M --> DB
    Q --> DB
    A --> DB
    A --> PAY[(Payment gateway<br/>stub in local)]
    A --> PRN[(Print agent)]
    H --> M
    PAY -.callback.-> H
```

---

## 1. Reconciled canonical decisions (where the 5 designs disagreed)

The layer designs diverged on a few points. These are the **binding** resolutions:

| Topic | The disagreement | **Canonical decision** | Why |
|---|---|---|---|
| Order status vocabulary | Data: `active/…/served`; State: `draft→…→completed` (no served); Sync: `draft→placed→…→served` | **`draft → submitted → confirmed → preparing → ready → served → completed`**, `cancelled` from any pre-`completed` state | Dine-in needs `served` (FOH delivers to table); it's already live in the site app. `draft`=open cart, `submitted`=sent. Takeout auto-passes `served`. |
| Line items storage | Data: separate `orderItems` table; Sync: embedded `items[]` array | **Separate `orderItems` table** | Adding one item patches one small row, not the whole order doc → far less data pushed to every KDS subscriber; enables per-line VAT snapshot + price-stable history. |
| Completion guard | — | **`ready→served→completed`; `completed` requires settlement** (payment captured OR pay-at-counter marked) | Cannot close an unpaid order. Payment runs as a parallel region; the `completed` transition is guarded on it. |
| VAT mode | Legacy: exclusive; Data: inclusive | **Inclusive, 12% default, single `vatConfig` singleton row** + optional per-item `vatRateOverride`; snapshot `{rate,mode}` onto each order/line | Czech menu prices are VAT-inclusive on the receipt; snapshotting keeps historical orders stable when the rate changes. |
| Money unit | All agree | **Branded `Cents` (integer haléř)**; VAT in basis points (`1200`) to avoid float drift | A stray dollars/cents or `0.12` float becomes a compile error, not a refund ticket. |
| Concurrency | State: `assertTransition`; Sync: `stateVersion` OCC | **Both**: `assertTransition` (legality) + `stateVersion` optimistic-concurrency token (intent/lost-update) | Convex serializes writes; `stateVersion` stops two staff double-advancing the same order. |
| Stats | Sync flagged full-table scans | **`dailyStats` rollup doc** patched inside transition mutations | `getStats` becomes O(1) instead of re-scanning all orders on every change for every KDS client. |
| Board feed | — | **Denormalized `isOpen` flag + `by_active` index** | One cheap range scan for "all live orders" instead of collect-all-then-filter. |

---

## 2. Data layer — the canonical schema (highlights)

Full schema lives in `packages/backend/convex/schema.ts`; shared literal unions in `validators.ts`, mirrored as `as const` arrays in `@fulala/domain` so schema and domain can never drift.

**This schema is the superset of all three legacy databases** — see
`docs/DATABASE.md` for the table-by-table reconciliation + migration map.

**Core tables:** `categories`, `menuItems` (the rich menu-app shape: i18n `{cs,en,zh}` names, `priceTiers`, `optionGroups`, allergens, dietary), `orders`, `orderItems`, `payments`, `webhookEvents`, `tables`, `tableSessions`, `qrCodes`, `qrScans`, `floorPlans`, `reservations`, `vatConfig` (typed singleton), `settings` (KV), `media` (canonical image registry), `galleryItems`, `storyContent`, `menuArchive`, `dailySnapshots`, `dailyStats`.

**Site/menu domains also folded in:** `displayLayouts`, `displayVersions`, `themePresets`, `displayAnalytics`, `analyticsAggregates`, `eventPackages`, `cateringMenus`, `schoolMeals`, plus `syncState` (flagged legacy — verify before prod).

**Auth tables:** Convex Auth's `authTables` (`authAccounts`, `authSessions`, …) + a `users` table extended with `role`/`isActive`. Configured in `convex/auth.ts`.

**Key field designs:**
- `orders`: `orderNumber`, `source: 'qr'|'online'|'staff'`, `fulfillment: 'dine-in'|'takeout'`, `status` (7-state), `tableId?`, `sessionId?`, `subtotal/tax/total` (Cents), `vatSnapshot:{rate,mode}`, `isOpen`, `stateVersion`, `paymentStatus`, lifecycle timestamps, `dayKey` (Prague-local).
- `orderItems`: `orderId`, `menuItemId`, **snapshotted** `name`/`unitPrice`/`selections`/`vatRate`, `lineSubtotal/lineTax/lineTotal` (Cents), `sortOrder`. Snapshots survive menu edits/deletes.
- `optionGroup`: `values: [{value, label?, priceDelta?, isDefault?}]` — a paid add-on can't exist without its price (illegal-states-unrepresentable).
- `vatConfig`: singleton `{rate:0.12, mode:'inclusive'}` — the *only* place VAT lives.

**Indexes that carry the realtime load:** `orders.by_active(isOpen,createdAt)` (KDS board), `orders.by_session(sessionId,status)` (guest cart/status), `orders.by_table(tableId,createdAt)` (table view), `orders.by_order_number` (public status), `orders.by_day(dayKey,status)` (reporting/reset), `orderItems.by_order(orderId,sortOrder)`, `menuItems.by_category(categoryId,sortOrder)`, `qrCodes.by_code`, `tableSessions.by_table_open(tableId,isOpen)`, `payments.by_intent(provider,intentId)`, `webhookEvents.by_event(provider,eventId)`.

**Money & VAT mechanics:** line tax is summed from **rounded per-line values** (not round-at-end) so every receipt line reconciles. `vatRate = item.vatRateOverride ?? vatConfig.rate`, snapshotted per line → mixed-rate orders (12% food + 21% beer) are itemizable and correct.

---

## 3. State layer — one lifecycle, typed edges

`@fulala/domain` (pure TS, **zero** svelte/DOM/Convex imports) exports machine definitions + pure functions; never running actors, never a concrete payment provider.

**Order machine (XState v5, parallel regions):**
- `lifecycle` region: `draft → submitted → confirmed → preparing → ready → served → completed`, `cancelled` from any pre-completion. Transitions sourced from a data adjacency map (`ALLOWED_TRANSITIONS`) so existing exhaustive tests survive; `COMPLETE` guarded by `paymentSettled`.
- `payment` region (parallel): `unpaid → settled`, driven by events from the payment machine/action.
- Exhaustive `never` guards on every status→UI mapping → adding a status without handling it is a compile error.

**Table-session machine:** `scanned → ordering ⟳(idle timer) → closed | abandoned`. Holds `guestTokens[]` (multi-device, one shared bill) + `orderIds[]`. `STAFF.CLOSE` is what sets `tables.status='cleaning'` — replacing today's premature status patching.

**Payment machine + Effect.ts:** `requires_payment → authorizing → authorized → capturing → captured → completed`, `failed`/`refunded` branches. The IO is a `PaymentProvider` Effect service with a **typed error channel** (`GatewayError | DeclinedError | NetworkError`); a Convex `action` runs `Effect.runPromise`, maps the result to `OK|DECLINED|ERROR`, and **never throws on business failure**. A `StubPaymentProvider` Layer makes the full pay-via-QR loop demonstrable on localhost.

**Authority split:** client actors are optimistic (cart edits, instant status moves); Convex is authoritative (re-reads `from` from the DB, runs `assertTransition` + `stateVersion`, recomputes all money, owns order numbers). Drift reconciles via a top-level `SERVER.SYNC` event fed by the Convex subscription.

---

## 4. Sync layer — the realtime nervous system

**Per-surface subscriptions (and the index each rides):**
- Guest menu/cart → `menu.list`, `orders.getCart(sessionId)` [`by_session`]. Cart is **local `$state`** until first persist (instant, zero round-trips), then promoted to a server cart for multi-device.
- Guest status → `orders.getPublicStatus(orderNumber)` [`by_order_number`] — no PII. (Replaces today's client-faked order number.)
- KDS board → `orders.liveBoard()` [`by_active`] — one range scan, grouped client-side.
- Stats strip → `getStats()` reads the `dailyStats` rollup (O(1)), not a table scan.
- Tables+QR dashboard → `tables.list`, `qrCodes.listLive`, `tableSessions.listActive`.

**Optimistic updates:** add-to-cart and advance-status patch the local query cache for snappy UX; Convex reconciles to authoritative truth and auto-rolls-back on rejection. **Never** optimistic for money — payment truth arrives via webhook.

**Concurrency:** `advanceStatus({id, expectedVersion})` — first writer bumps `stateVersion`; the loser gets `STALE`, rolls back, snaps to the winner's state. Convex's transactional serializability gives ordering for free.

**Payment idempotency (survives retries/duplicate callbacks):** `webhookEvents` is a dedupe ledger keyed `(provider,eventId)`; the webhook `internalMutation` no-ops if the event was seen, runs in one transaction (so concurrent duplicates can't both pass), and applies a `RANK` monotonic guard against out-of-order delivery. Our `idempotencyKey = ${orderId}:${attempt}` is also sent to the gateway. Capture patches `orders.paymentStatus` → guest status + KDS re-render instantly (same doc both watch).

**QR scan → session:** `openSessionFromScan({code, sessionId})` is idempotent per `(session,code)` (fixes today's count-on-every-mount bug), bumps `scansCount` (live on dashboard), and opens/reuses a table-scoped `tableSession` so every order from that scan is bound to the table.

**Native/offline:** Convex gives reconnect + resubscribe + self-healing snapshots + mutation retry for free. A native client adds a durable mutation queue (safe because every mutation is idempotent or version-guarded) and treats cached reads as possibly-stale.

---

## 5. Storage layer — persistence, migration, portability

**Image model (canonical):** standardize on the site app's `media` metadata table (every blob gets a queryable, exportable row). Upload via `generateUploadUrl` → POST bytes → `saveFile`. **Serve only via on-read `ctx.storage.getUrl(storageId)`** (signed CDN URL) — never persist a `.convex.cloud` URL. This single rule is what makes the future Hetzner move invisible to the UI.

**Migration pipeline (all local, prod never touched):**
1. **Owner** runs `convex export --include-file-storage` on each source (the existing `backups/*.zip` were taken *without* this flag → blobs are absent; see finding F2).
2. Pure mapping functions (`packages/backend/migration/transform/*.ts`, unit-tested) reshape each legacy schema → canonical; resolve `category` slug → `categoryId`; re-mint cross-source ids and rewrite FKs via lookup maps; `×100` all whole-CZK prices → Cents; **discard legacy 21%/10% tax and recompute at 12%**.
3. Load into a **fresh isolated dev** deployment via programmatic seed (transactional FK remap, idempotent upsert by natural key).
4. Images: if blobs present, `import --replace` then remap old→new storageId by `(filename,contentType)`; if absent, reconstruct from static `/images` assets via re-upload.
5. Deterministic `seed:testFixture` keyed by slug/itemCode (tests never assert on minted `_id`).

**Backups/ownership:** `pnpm backup` = `convex export --include-file-storage`; nightly CI → offsite object storage with rotation. A snapshot `.zip` is the unit of data ownership *and* the Hetzner migration artifact.

**Hetzner portability (documented, not executed):** self-hosted Convex container + Postgres + S3-compatible blob store behind Caddy/Traefik TLS; web stays on Vercel pointing at `backend.fulala.cz`. What changes: env URLs, deploy target, stand up Postgres+bucket. What doesn't: schema, functions, query/mutation code, image flow.

---

## 6. Presentation layer — three apps, one spine

**Apps:** `apps/web-site` (marketing + guest ordering, SSR/SEO), `apps/web-menu` (menu builder + TV display), `apps/control-center` (NEW: KDS, tables/QR dashboard, staff POS — *mostly relocated* existing admin routes + 2 genuinely new surfaces).

**Three ordering surfaces, one cart spine** (`@fulala/ui` `<MenuBrowser>` + `<OrderCart>` + the order machine):
| Surface | Route | Session acquisition |
|---|---|---|
| Dine-in QR | web-site `order/[tableCode]` | QR → `qrCodes.getByCode` → `openSessionFromScan` |
| Order-ahead | web-site `order/ahead` | contact + pickup slot, no table |
| Staff manual entry | control-center `pos/[tableCode?]` | staff selects/creates table session |

**`packages/ui`:** promote the site app's UI kit (`Button/Card/Badge/Dialog/DataTable/Tabs`) + the menu app's richer ordering components (`OrderCart/ModifierSelector/OrderReceipt` — they have bill-split + modifiers) + menu atoms (`PriceTag/BilingualName/AllergenBadge/MenuItem`). **Theming survives UnoCSS untouched** because it's 100% CSS custom properties (`themeToCssVars`), not utility classes.

**Component↔state contract:** components bind to (a) a Convex reactive query, (b) an XState actor snapshot, (c) `@fulala/domain` pure functions for derivation — and emit only intents. Zero money math / transition rules in components.

**Headless contract:** web-only = marketing/SEO/TV pages; portable = the 3 ordering surfaces + guest status + KDS + tables/QR dashboard. A native client reaches parity by calling the same Convex functions + porting `@fulala/domain`.

---

## 7. UnoCSS migration (asymmetric — go in eyes-open)

- **web-menu:** ~1 day. It's CSS-var/scoped-`<style>` driven; `app.css` is one `@import "tailwindcss"`. Swap plugin, delete import, done.
- **web-site:** the real cost. **Phase 0 (compat mode, 2–4 days, pixel-identical):** add `presetWind3` (existing `class="bg-fulala-red px-4"` keeps working), lift `@theme` tokens + `theme/defaults.ts` into `uno.config.ts` `theme`, port hand-written `app.css` blocks to `shortcuts`/`preflights`, gate on Storybook+Playwright screenshot parity (≤0.1% tolerance).
- **Attributify/tachyons:** opt-in on new/touched components first. A full AST-aware codemod (Svelte compiler parse, not regex — dynamic `class={...}`/`class:` bindings will break a naive one) is **deferred/optional** — it's an authoring-style change with no user-visible effect.

`uno.config.ts` presets: `presetWind3` (responsive utilities preserved) + `presetAttributify` + `presetTypography` (+ optional `presetTagify`). Shared from `packages/config`, extended per app.

---

## 8. Execution sequence (strangler, localhost-only)

See `openspec/changes/establish-unified-platform/tasks.md` for the checklist. Order:

0. **Foundation** — pnpm Turborepo; `packages/config` (strict tsconfig + `uno.config`); move both apps in; boot on localhost. **Fix F1: new isolated dev Convex; never point dev at prod.**
1. **Domain core** — `@fulala/domain`: `Cents`, pricing/VAT (12%), option validation, the order/table-session/payment XState machines (+ tests, no UI dep).
2. **Unified backend** — canonical schema; `vatConfig` singleton; auth/roles; pure mapping functions; **seed from exported snapshots (F2: `--include-file-storage`)**; headless contract test (full lifecycle through Convex fns alone).
3. **Migrate apps** onto unified backend (menu first, then site); route all logic through domain + backend.
4. **QR provisioning** — generate/bind/rotate/deactivate; idempotent scan → table-scoped session.
5. **Ordering modes** — dine-in QR, order-ahead, staff entry on one spine; server-authoritative validation + recompute; daily numbering (Prague TZ).
6. **Payments** — provider interface + stub; Effect.ts edge; idempotent capture + `webhookEvents` ledger; reconcile to order.
7. **Control center** — KDS board (`liveBoard`/`by_active`), tables+QR dashboard, staff POS, guest status; `dailyStats` rollup.
8. **UnoCSS** — web-menu swap; web-site Phase 0 compat + parity gate; attributify incremental.
9. **Cleanup + verify** — retire legacy tables; `turbo run check test` green; full localhost demo (provision QR → scan → order ×3 modes → pay stub → KDS → status); `openspec validate --strict`.

**Separate, owner-approved phase (out of scope now):** real payment gateway; production provisioning/cutover; Hetzner self-host.

---

## 9. Critical findings from the code (do not lose these)

- **F1 — dev points at prod.** `fulala-live-menu/.env.local` sets `CONVEX_DEPLOYMENT=dev:cheery-setter-27` (= **production**). The unified backend MUST use a separate isolated dev deployment; this anti-pattern is exactly what "localhost-first, prod untouched" exists to kill.
- **F2 — backups lack blobs.** Existing `backups/*.zip` were exported **without** `--include-file-storage` (verified: no `_storage/` dir). Migration must re-export with the flag (owner-run) or reconstruct images from static `/images` assets.
- **F3 — VAT is a live money bug.** Site charges 21%, menu 10%; neither matches the correct 12% CZ food rate. Legacy tax values are **recomputed, not converted**, during migration.
- **F4 — auth hash is weak.** ✅ *Resolved.* The SHA-256 `users.passwordHash` (and the site app's `adminUsers`/`adminSessions`) are retired in favour of **Convex Auth** (`packages/backend/convex/auth.ts`): the Password provider stores credentials in `authAccounts` (scrypt). The `users` table now holds only identity + `role`.
- **F5 — scan over-counts.** `recordScan` increments on every mount; replaced by idempotent `openSessionFromScan`.
- **F6 — full-table scans.** `getStats`/`listActive` collect the whole orders table per change; replaced by `dailyStats` rollup + `by_active` index.
