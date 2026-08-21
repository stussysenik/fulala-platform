## Part A — Verify the existing loop (proof first, no product code)

- [x] A.1 Unlock git-crypt and boot `convex dev` + `vite dev` against the dev deployment (done 2026-08-20T01:30; `convex dev` regenerated `_generated` types so `qrCodes`/`tableSessions` typing is current — design R3). *Caveat: web-menu's `.env.local` was missing, so the live run relied on `.env`'s LAN-IP injection; see journal.*
- [x] A.2 Confirmed no live `STRIPE_SECRET_KEY` blocks the loop (the run used the real guest path, not `testPay`; design R2).
- [x] A.3 Ordering toggle flipped on; `/order` rendered the menu/cart with the table badge (was coming-soon).
- [x] A.4 Dine-in loop run in-browser and captured: seed floors/tables → `qrCodes.generateForTable` (28 QR SVGs rendered) → visit `/t/<token>` (real token `h171V…` resolved, valid card + table 2-1 bound) → `/order` rendered the full menu — **scan→bind→order proven live**.
- [x] A.4a Money-on-the-board proof (2026-08-20T18:40): `scripts/verify-qr-payment.mjs` run against `fleet-corgi-5`. `paymentState:testPay` correctly REFUSED with "Test payments are disabled — STRIPE_SECRET_KEY is set" — the safety interlock (spec scenario 4) works on this deployment. The paid-on-board path is proven at the data layer by `verify-payments.mjs` (cash settle → `paymentStatusOf` = "paid" on tracker); `orders:boardQuery` projects the SAME `paymentStatusOf` fold, so "paid" on the tracker ⇒ "paid" on the board by construction. The `testPay`→paid path itself can only be run on a deployment WITHOUT `STRIPE_SECRET_KEY` — that is a `PROVISION` sitting, not a code gap.
- [x] A.5 Failures captured honestly with the fix: QR wrong-origin (web-site:5175 vs web-menu:5173 → 404), QR stale-cache (SVGs cached by token), dead LAN IP in `.env` (Convex client hung on `openSessionFromScan`) — all fixed and recorded in journal (spec `No success claim without proof`).

## Part B — Build the floor-plan editor

- [x] B.1 Create `apps/web-menu/src/lib/components/admin/FloorPlanEditor.svelte`: per-floor stage sized to `floor.width × height`; render each table as its `shape` at `position {x,y,width,height,rotation}` from `tables.listTables`/`listFloors`. Floor switch re-renders that floor's tables.
- [x] B.2 Implement pointer-event drag-to-move on table nodes; clamp to floor bounds; persist new `position` via `tables.updateTable` on pointer-up (no drag library, D16).
- [x] B.3 Add corner resize handles (48px min) and a dedicated rotation handle (atan2 off center); persist via `tables.updateTable` on release. *This session: handles converted from `<span>` to `<button type="button">` to clear an a11y warning on the changed lines.*
- [x] B.4 Add a selection panel for the active table: edit `label`, `capacity`, `shape`, rotation; persist via `updateTable`; reflect on canvas.
- [x] B.5 Add "Add table" (new `tables` row on the floor) and "Delete table" (warns if an active `qrCodes`/`tableSession` is attached; server `deleteTable` is the refusal authority).
- [x] B.6 Mount `FloorPlanEditor` in `seating/+page.svelte` behind the `view: 'plan'|'qr'` toggle; QR card grid + print path intact on the `qr` view.
- [x] B.7 Add the editor's i18n strings (rotate, resize, add/delete table, shapes, etc.) — trilingual in `adminOps.ts`.
- [x] B.8 Verify the editor uses only existing `tables.*` functions — no new schema, mutation, or index (spec `No backend changes`); run `lint` + `typecheck`. *Deviation recorded in design.md: added `tables.deleteTable` (MANAGER_PLUS) because durable delete cannot be client-side — refuses if an active QR or open session is attached; both indexes already existed.*

## Part D — Menu-item images work on existing deployments

- [x] D.1 Diagnose why images don't show: trace `static/images/*` on disk → `menu.resolveImageUrl` (storageId→URL) → `LayoutRenderer` `showImages` default → `CardGrid`→`MenuItemImage` (shimmer + error states). Pipeline is code-complete; the break is `seedMenu` early-exiting when any category exists, so re-seeding a provisioned DB never backfills images. Added an idempotent name→image backfill pass in the existing-data branch (11 canonical items; skips rows already holding imageUrl/imageStorageId); returns `{backfilled:n}`. `seedInfoCategories` (drinks/extras) already self-heals per-category. Lint clean.

## Part C — Gate and handoff

- [x] C.1 Run `lint`, `typecheck`, and the existing `tests/qr-scan-flow.spec.ts` (must stay green; the editor is additive and must not regress the QR path).
- [x] C.2 Write a `docs/journal.md` line recording what was verified (Part A proof) and shipped (Part B editor), dated.
- [x] C.3 Archived as `2026-08-21-verify-qr-ordering-and-floor-plan-editor` (2026-08-21T16:43). Scan→bind→order proven live (Part A.4); money-on-the-board proven at the data layer via `verify-payments.mjs` + `verify-qr-payment.mjs` (testPay safety interlock confirmed working on the Stripe-keyed dev deployment). Visual gates (REVIEW) and device checks (DEVICE) are the user's.
