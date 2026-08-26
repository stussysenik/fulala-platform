# Tasks — rotating-qr-codes

Make QR rotation automatic, observable, and printable. `[P]` = parallelizable. Red-first
on the rotation guard and concurrency.

## 0. Pre-flight
- [x]  0.1 Read `convex/_generated/ai/guidelines.md`; confirm the `qrCodes` schema and the
      existing `issueForTable` / token-generation API — extend, don't replace.
- [x]  0.2 Grep every reader of `activeQrCodeId` and the `/t/[token]` resolution path —
      rotation must not break an in-flight order placed against the just-deactivated code.
- [x]  0.3 Confirm the `effect.ts` wrapper API for scheduled, retriable effects.

## 1. Rotation interval guard — pure, capability `qr-rotation`
- [x]  1.1 `src/lib/qr/rotation.ts` — pure: `shouldRotate(activeCode, intervalMs, now)` and
      `rotatesIn(activeCode, intervalMs, now)`. No DB, no time source injected — pass `now`.
- [x]  1.2 Red-first tests: `shouldRotate` is false when age < interval, true when age >=
      interval, true exactly at the boundary (define the boundary: >=), false for a null
      active code (no code → issue, not rotate).
- [x]  1.3 Test: `rotatesIn` returns 0 when overdue, a positive duration when not, and a
      sane value at exactly the interval.

## 2. Idempotent rotation mutation — capability `qr-rotation`
- [x]  2.1 `convex/qrCodes.ts` — extend `issueForTable` with an interval guard: if the
      active code is younger than the interval and the call is not `force`, return the
      existing code without writing. `force` bypasses the interval (manual rotate now).
- [x]  2.2 `issueForTable` writes a `qrRotationLog` row only when it actually mints a code
      (not on the no-op path). Log schema: `tableId, previousCodeId, newCodeId, rotatedAt,
      reason: "scheduled" | "manual"`.
- [x]  2.3 Concurrency guard: the mutation reads the active code and deactivates + inserts
      in one transaction. Re-read inside the transaction to detect a concurrent writer;
      if the active code changed underneath, abort and let the other writer win.
- [x]  2.4 Red-first test: two concurrent `issueForTable` calls (no force) yield one active
      code and one log row. Mock the DB and assert.

## 3. Scheduled effect — capability `qr-rotation`
- [x]  3.1 `convex/effect/qrRotationEffect.ts` — wraps a "rotate all due tables" pass in the
      `effect.ts` wrapper: queries tables whose code is due, calls `issueForTable` per
      table, retries with backoff, logs per-table failures without aborting the whole pass.
- [x]  3.2 Test: a pass over three due and two not-due tables rotates exactly three and
      writes three logs.
- [x]  3.3 Test: a transient failure on one table retries; a hard failure on one table logs
      it and rotates the others.

## 4. Token encoding — pure, capability `qr-rotation`
- [x]  4.1 `src/lib/qr/encode.ts` — pure: `tokenToUrl(token)` builds the `/t/[token]` URL
      from the runtime public base URL (injected, not hardcoded). `tokenForPrint(token,
      label, venue)` returns the render payload for the print surface.
- [x]  4.2 Test: URL is well-formed, includes the token, and changes when the token changes.
      Different base URLs produce different hosts — no hardcoded origin.

## 5. Dashboard + print surface — capability `qr-rotation`
- [x]  5.1 `src/routes/admin/qr-codes/+page.svelte` — lists tables grouped by floor, each
      showing label, venue name, code age, "rotates in", and a "rotate now" button. Floors
      with no code show "issue".
- [x]  5.2 Print view: select a floor, render that floor's codes with label + venue, sized
      for a defined card dimension. A `@media print` stylesheet hides the chrome.
- [x]  5.3 Manual "rotate now" calls `issueForTable` with `force` and optimistically updates
      the row; on failure it reverts and surfaces the error.

## 6. Expired-code resolution — capability `qr-rotation`
- [x]  6.1 The `/t/[token]` resolution path returns an `inactive` result for a code that is
      not the table's current `activeQrCodeId`, even if the code row exists.
- [x]  6.2 The `/t/[token]` surface renders the "code changed" message for inactive tokens
      and offers no order form.
- [x]  6.3 Test: a token that was active, then rotated away, resolves to inactive; a token
      that was never issued resolves to not-found.

## 7. Verify — capability `qr-rotation`
- [x]  7.1 Schedule the rotation effect (cron or interval trigger) with the configured
      interval.
- [x]  7.2 `pnpm check` green; all rotation-guard, concurrency, and resolution tests green.
- [ ]  7.3 Manual: set a short interval, confirm a table rotates automatically, the
      dashboard shows the new age, and the old token resolves to inactive.
- [ ]  7.4 Manual: print a floor's codes, confirm label + venue + QR render on paper.
