# Tasks — activate-unified-commerce

> **Localhost-only.** Canonical backend = `packages/backend`. Money = integer haléř. VAT 12% inclusive.
> HARD GATE: no step deploys, reads, or writes production. Owner validates in-browser before the change is considered done.
> Strangler order — each phase verified before the next; the app re-point (Phase E) is gated on a seeded, contract-green canonical deployment.

```mermaid
mindmap
  root((Activate commerce))
    A Menu visible
      seed attaches image blobs (F2)
      resolveMediaUrl returns signed URL
      idempotent re-seed
    B QR on canonical
      port qrCodes.ts
      rotation keeps scan history
      stats / bulk / deactivate
    C Table sessions
      tableSessions.ts -> domain machine
      openOnScan idempotent
      orders require active session
    D Payments stub
      provider interface + stub
      capturePayment idempotent
      capture settles order
    E Re-point + wire UI
      apps -> canonical backend
      wire dead pay buttons
      retire transitional menu/qr
    F Verify
      upgrade contractCheck
      unit + integration green
      OWNER localhost gate
```

## Phase A — Menu renders with images (`menu-display`) ✅ verified live 2026-06-17
- [x] A.1 `media.ts` (`generateUploadUrl`, `linkItemImage` idempotent, `itemsMissingImage`) + `scripts/seed-images.mjs` host-side uploader (Convex can't read local FS). `seed.ts` backfills `itemCode` so linking stays idempotent across data drift.
- [x] A.2 `menu.ts listMenu` returns non-null signed `imageUrl` — VERIFIED: both items resolve `http://127.0.0.1:3210/api/storage/…`.
- [x] A.3 Verified live: seed + `node scripts/seed-images.mjs` → `convex run menu:listMenu` shows real image URLs for Pork Soup Dumplings + Jasmine Tea.

## Phase B — QR provisioning on the canonical backend (`qr-provisioning`) ✅ verified live 2026-06-17
- [x] B.1 `packages/backend/convex/qrCodes.ts` — `create`, `generateForAllTables`, `list`, `get`, `getByCode`, `getByTable`, `toggleActive`, `regenerate`, `remove`, `getStats` (adapted: no `url`/`qrCodeId`; URL derived from `code`).
- [x] B.2 Rotation preserves scan history: `regenerate` issues new code, stamps `rotatedAt`, carries `scansCount` forward.
- [x] B.3 Bulk-generate skips already-coded tables; `pathFor` derives the order path from `code`.
- [x] B.4 Verified live via the contract + gate checks (`scanned TBL-… → session`).

## Phase C — Table sessions + order binding (`table-sessions`) ✅ verified live 2026-06-17
- [x] C.1 `packages/backend/convex/tableSessions.ts` — `openOnScan` (validate+scan via shared `touchScan`, idempotent find-or-create), `getActiveSession`, `getSession`, `closeSession`; flips table occupancy.
- [x] C.2 `orders.createOrder` requires an `active` session for dine-in; attributes items to the session's table.
- [x] C.3 Scan validation gates the session (deactivated/rotated codes open none).
- [x] C.4 Verified live (`runGateChecks`): ✓ no order without session, ✓ re-scan same session, ✓ deactivated refuses.

## Phase D — Payments stub provider + capture (`online-payments`) ✅ verified live 2026-06-17
- [x] D.1 `lib/payments/provider.ts` — `PaymentProvider` with typed `Result` (no opaque throws).
- [x] D.2 `lib/payments/stub.ts` — deterministic localhost provider; `simulate: decline|unavailable` + invalid-amount typed errors.
- [x] D.3 `payments.ts` — `capturePayment` (idempotent via `by_idempotency`; pay-via-QR authorize→capture→settle; pay-at-counter deferred), `recordCounterPayment`, `getPaymentForOrder`.
- [x] D.4 `settleOrder` demoted to internal `applySettlement` helper; only capture/counter-payment set `settled`.
- [x] D.5 Verified live: capture settles; ✓ duplicate capture no-op (idempotent re-capture in contract trace); ✓ unsettled order cannot complete (gate G4).

## Phase E — Re-point apps + wire UI (`platform-foundation`)
- [ ] E.1 Point `apps/web-menu/.env.local` and `apps/web-site/.env.local` (`PUBLIC_CONVEX_URL`/`VITE_CONVEX_URL`) at the canonical deployment. **Precondition:** canonical deployment seeded (incl. blobs, Phase A) and contract-green.
- [ ] E.2 Rebind `apps/web-site/src/routes/admin/qr-codes/+page.svelte` to canonical `api.qrCodes.*`; confirm list/stats/create/bulk/rotate/deactivate/remove all resolve.
- [ ] E.3 Rebind `apps/web-site/src/routes/order/[tableCode]/+page.svelte`: resolve code → `openOnScan` → session-bound order; **wire the dead pay buttons** to `payments.capturePayment` (pay-via-QR) and the pay-at-counter choice; show success/declined UI.
- [ ] E.4 Retire web-site's broken legacy `convex/menu.ts` query (`category` filter); web-site reads menu via the unified contract / embedded menu app.
- [ ] E.5 Verify (localhost): both apps boot against canonical; menu shows photos; admin QR fully operable; scan→order→pay loop runs.

## Phase F — Verification + cleanup
- [x] F.1 `contractCheck.ts` upgraded — drives scan→session→order→`capturePayment`→complete; no direct settle. Verified `ok:true`.
- [x] F.1a `runGateChecks` action added — adversarial negative-path proof (G1–G4 all ✓ live).
- [ ] F.2 Add vitest integration coverage mirroring the live gate checks (currently proven via the live `runGateChecks` action, not yet as CI unit tests).
- [ ] F.3 Retire the transitional `apps/web-site/convex/{qrCodes,...}` modules now superseded (within the monorepo; live deployments untouched).
- [ ] F.4 `pnpm -w turbo run check test` green across packages/apps touched; `tsc --noEmit` clean.
- [ ] F.5 `openspec validate activate-unified-commerce --strict` passes.
- [ ] F.6 **STOP — OWNER validates the full loop in-browser on localhost** (scan → menu w/ photos → order → pay-via-QR stub → paid on board) before the change is archived.

## Out of scope
- [ ] Real payment-gateway selection/integration (separate, owner-approved phase).
- [ ] Preserve-everything legacy data import (`establish-unified-platform` Phase 2.5).
- [ ] Production provisioning / cutover of live links.
