# Tasks — stress-test-suite

The between-deploy verification layer. `[P]` = parallelizable across the four layers. This
change owns the cross-cutting harness; per-change unit tests live with their changes.

## 0. Pre-flight
- [ ] 0.1 Confirm the test runner available in the workspace (Vitest is the SvelteKit
      default; confirm `vitest` is present).
- [ ] 0.2 Confirm a headless browser tool is available for smoke (Playwright preferred;
      confirm `playwright` or `@playwright/test`).
- [ ] 0.3 Agree the load model with the user: 1000 guests/week, peak-hour concentration
      ratio, latency budget, error-rate threshold. Write these numbers into
      `docs/DECISIONS.md` as a `DECIDE` sitting — they parameterize the harness.

## 1. Unit test harness — capability `testing`
- [ ] 1.1 `tests/unit/` — one test file per pure module. Each test injects time and IO;
      no `setTimeout`, no network, no real clock.
- [ ] 1.2 A coverage bar / explicit inventory: a change that adds a pure module without a
      covering test fails the gate. Enforce via a test that imports the module inventory.
- [ ] 1.3 `pnpm test:unit` runs the full unit layer in under a second per module and is
      deterministic (seed where randomness is used).

## 2. Race tests — capability `testing`
- [ ] 2.1 `tests/race/` — scenario tests for the four named races: last-slot, last-pack,
      concurrent QR rotation, stock decrement. Each drives true concurrency (parallel
      async tasks against the mutation) and asserts the exact-count invariant.
- [ ] 2.2 Each race test fails the gate if the invariant breaks — a two-success or
      zero-success outcome is a hard failure.
- [ ] 2.3 These run on every push to an ordering change; `pnpm test:race` is a CI gate.

## 3. Load harness — capability `testing`
- [ ] 3.1 `tests/load/model.ts` — the 1000-guest/week load model: guests-per-day,
      peak-hour concentration, order size distribution, type mix. Parameters from the
      `DECIDE` sitting.
- [ ] 3.2 `tests/load/run.ts` — drives the order pipeline (via the public API seam, not
      the UI) at the modeled load. Records latency, error rate, and oversell.
- [ ] 3.3 Invariant checks at the end of the run: capacity and stock reconcile (nothing
      oversold); the ledger hash chain verifies; every price snapshot matches the menu at
      its time.
- [ ] 3.4 Assert: p95 latency < budget, error rate < threshold. Fail the gate on breach.
- [ ] 3.5 `pnpm test:stress` runs the model. It is allowed to be slow (it is load), but it
      is deterministic given a seed.

## 4. Smoke suite — capability `testing`
- [ ] 4.1 `tests/smoke/` — Playwright checks against the deployed `/order` and a real
      `/t/[token]`: render a real item, add to cart, submit, receive a tracker, and the
      order lands on the command center on the right table.
- [ ] 4.2 Latency budget per check; fail the gate on breach.
- [ ] 4.3 Runs post-deploy in CI; failure blocks promotion to live. The failure surfaces
      the failing URL and the assertion — not a generic "smoke failed."

## 5. Legibility pass — capability `testing`
- [ ] 5.1 Every test is named `<module> — <exact outcome>` (e.g. `slots — closed day
      yields none`). Review each name proves one behavior without reading the body.
- [ ] 5.2 Each test has exactly one primary assertion named in its title. Setup
      preconditions do not count as the test's outcome.
- [ ] 5.3 A reviewer who never saw the code reads every test name and can state the
      behavior it proves.

## 6. CI gate — capability `testing`
- [ ] 6.1 Wire `pnpm test:unit` and `pnpm test:race` to run on every push. `pnpm
      test:stress` runs on merge to the release branch (it is slower). Smoke runs
      post-deploy.
- [ ] 6.2 A green gate is required to promote to live. Document the gate in
      `docs/FACTORY.md` (the deploy chapter).

## 7. Verify — capability `testing`
- [ ] 7.1 `pnpm test:unit` green, deterministic, fast. `pnpm test:race` green against
      the current code. `pnpm test:stress` green at the modeled load with no oversell.
- [ ] 7.2 Break a race intentionally and confirm the harness catches it (the test is
      only trustworthy if it fails when the bug is present).
- [ ] 7.3 Manual: run the smoke against a deployed `/order`; confirm a real item, a
      working cart, a returned tracker, and the order on the board on the right table.
