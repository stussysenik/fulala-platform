## Why

A QR code on a table is a front door to the ordering system. A static code is a door that
never changes — anyone who photographed it yesterday can hand it to someone who was never in
the restaurant. The user's requirement is explicit: "QR codes should rotate." The
underlying `convex/qrCodes.ts` already mints a fresh crypto token per rotation via
`issueForTable`, which deactivates the old code — the mechanism exists, but rotation is
manual and there is no schedule, no dashboard, and no guarantee it happens.

This change makes rotation **automatic and time-bound**, gives managers a per-table view
of their codes, and guarantees a printed QR always resolves to a live code.

## What Changes

- **NEW `qr-rotation` capability** — an automatic rotation schedule: every table's QR code
  rotates on a configurable interval (default 24h) or on demand. Rotation is an idempotent
  write: if the current code is younger than the interval, nothing happens.
- **Rotation is observable** — every rotation writes a `qrRotationLog` row with the table,
  the previous token's last-active time, and the new token's issue time. The dashboard
  shows "rotates in 14h" per table.
- **Printable codes** — a `/admin/qr-codes` surface renders every table's current code,
  sized for print (with the table label and venue name from the floor plan), so the physical
  card on the table is regenerated when codes rotate.
- **Rotation runs in an effect** — the scheduled rotation uses the `effect.ts` wrapper so a
  transient DB blip retries instead of silently skipping a table.

## Impact

- Affected specs: `qr-rotation` (new), `qr-binding` (modified)
- Affected code: `convex/qrCodes.ts` (extend `issueForTable` with interval guard), new
  `convex/qrRotationLog.ts`, new `src/lib/qr/encode.ts` (pure token→URL), scheduled effect
  entry, new `src/routes/admin/qr-codes/+page.svelte` (dashboard + print).
- Depends on: existing `qrCodes` schema and `issueForTable` (which this extends), and the
  floor plan's `venueName`/`table.label` for print rendering (reads only).
- Blocks: nothing hard. The unified ordering shell reads whatever the active code is; it
  does not care how often it rotates.
- Out of scope: animated/rotating visual codes, per-guest single-use codes. The rotation
  is time-based per table, which is what the requirement states.
