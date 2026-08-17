## Why

The user wants a product that "handles the volume of like 1000 new people a week," with
unit tests and stress testing *between deployments*, and code that is unambiguous — "one
meaning, impossible to understand it differently." The changes above build the product;
this change proves it survives contact with real load and that a deploy never regresses the
guarantees the specs make.

Today verification is manual ("hand over the URL, it is a REVIEW sitting"). That does not
scale to a thousand guests a week, and it does not catch the race conditions the specs
explicitly call out (last slot, last pack, concurrent capacity). This change makes the
load-bearing guarantees machine-checkable and gate the deploy on them.

## What Changes

- **NEW `testing` capability** — a layered test suite that runs between every deploy:
  - **Unit layer** — the pure logic this batch introduced (slot math, zone math, stock
    ledger, QR rotation guard, lifecycle machines) is covered by fast, deterministic unit
    tests. This is mostly already specified in each change's tasks; this change owns the
    harness and the coverage bar.
  - **Concurrency / race layer** — property and scenario tests for the races the specs
    name: last slot, last pack, concurrent QR rotation, stock decrement. These are the
    tests that must be green before a deploy touches the ordering path.
  - **Load layer** — a stress harness that drives the order pipeline at the target volume
    (1000 guests/week, with its peak-hour concentration) and asserts latency, error rate,
    and that capacity/stock are never oversold under load.
  - **Smoke layer** — post-deploy, the served `/order` and `/t/[token]` surfaces are hit by
    a headless browser and must render a real menu item, accept a cart, and return a
    tracker, within a latency budget.

## Impact

- Affected specs: `testing` (new).
- Affected code: new `tests/unit/`, `tests/race/`, `tests/load/`, `tests/smoke/`, a CI gate
      config, and a `pnpm test:stress` script. No production code changes — this is a test
      and CI change only.
- Depends on: every other change in this batch (it tests what they build). It should land
      last, or alongside each change's own unit tests.
- Blocks: nothing. It is a verification layer.
- Out of scope: replacing the per-change unit tests (those stay with their changes); this
      owns the cross-cutting race, load, and smoke layers and the CI gate that runs them.
