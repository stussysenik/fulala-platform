# Tasks — the-pass

> Localhost-only. Kernel = `packages/backend` (3210). Verify in-browser at
> `http://127.0.0.1:5181/service/kitchen`.

## Phase 1 — Live board backend
- [x] 1.1 `orders.serviceBoard` — active orders (submitted→served) + line items + table name, oldest first.
- [x] 1.2 Confirm `orders.transitionOrder` enforces legal edges + `stateVersion` (existing, domain-mirrored).

## Phase 2 — Station registry + flavored views
- [x] 2.1 `lib/service/stations.ts` — kitchen / expo / floor / pass; each declares watched statuses + one forward action per status.
- [x] 2.2 `/service/[slug]` — filter the one live board to the station; render tickets; status-matched advance button; station switcher.
- [x] 2.3 Advance via `transitionOrder` with the ticket `stateVersion`; surface blocked transitions (e.g. served→completed needs settlement).
- [x] 2.4 Verify in-browser: 36 live tickets render; tapping Accept on ORD-5 advanced submitted→confirmed live with no reload.

## Phase 3 — Follow-ups (not in this change)
- [ ] 3.1 Per-line station routing: add `orderItems.station` (derived from item category) + per-item status so drinks route to `bar` and food to `kitchen` independently.
- [ ] 3.2 Customer-facing live status (see `customer-order-status` follow-up): the table sees its order advance as stations tap.
- [ ] 3.3 Sound/queue-age cues + bump-bar ergonomics for real kitchen use.
- [ ] 3.4 Access control: `/service/*` behind staff auth before any non-local deploy.
- [ ] 3.5 Owner gate: run the full QR → order → pay → kitchen → ready loop in-browser.
