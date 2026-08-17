# Tasks — custom-floor-plan

Build the canvas editor that makes the floor plan editable and white-label ready.
`[P]` = parallelizable. Geometry and layout logic is pure and red-first. The editor state
machine EXTENDS the existing `src/lib/canvas/machine.ts` pure-transition pattern
(`(phase, event) → phase`, no runtime dep) — it does not add XState.

## 0. Pre-flight
- [ ] 0.1 Read `convex/_generated/ai/guidelines.md`; confirm the `floorPlans` and `tables`
      schema shapes the editor must write. Do not widen the schema without a reason.
- [ ] 0.2 Grep `seedSeating` and every reader of `floorPlans`/`tables` — the editor must be
      one writer among known readers, and the seed must become idempotent-guarded.
- [ ] 0.3 Read `src/lib/canvas/machine.ts` — the editor state machine follows its
      pure-transition pattern (`EditorPhase`/`EditorEvent`, `(phase, event) → phase`).

## 1. Geometry core — pure, capability `floor-plan`
- [ ] 1.1 `src/lib/floor-plan/geometry.ts` — pure functions, no DOM: `hitTest(table, point)`,
      `clampToCanvas(rect, canvasSize)`, `overlaps(a, b)`, `tablePath(shape, rect)` (SVG
      path per shape). No imports of Convex or Svelte.
- [ ] 1.2 Red-first tests: hitTest is true for a point inside the rect, false outside, and
      correct on the edge (define edge behavior and test it — pick inclusive, stick to it).
- [ ] 1.3 Red-first tests: clampToCanvas never returns a rect that exceeds the canvas;
      overlaps detects intersection and returns false for adjacent-but-not-overlapping.
- [ ] 1.4 Test: `tablePath` returns a valid path string for each shape; oval and rectangle
      differ.

## 2. Editor state machine — pure, capability `floor-plan`
- [ ] 2.1 `src/lib/floor-plan/editorMachine.ts` — pure transition function in the
      `src/lib/canvas/machine.ts` style: phases `idle`, `placing`, `moving`, `selected`;
      events `ADD_TABLE`, `MOVE_TABLE`, `DELETE_TABLE`, `CHANGE_SHAPE`, `SAVE`, `UNDO`,
      `REDO`. History stack is a pure reducer over an immutable list of layout snapshots —
      undo/redo is `past`/`present`/`future`, not a global. No runtime dep.
- [ ] 2.2 Red-first test: a sequence ADD → ADD → MOVE → UNDO restores the pre-move position;
      REDO re-applies it.
- [ ] 2.3 Test: SAVE commits the working layout to Convex (mock the mutation) and does not
      mutate the working layout on failure.
- [ ] 2.4 Test: the machine rejects a table that overlaps an existing one or exceeds the
      canvas with a named error (the UI shows it).

## 3. Canvas surface — capability `floor-plan`
- [ ] 3.1 `src/routes/admin/floor-plan/+page.svelte` — renders the current layout from
      `floorPlans`/`tables`, wires pointer events to the machine, renders each table by
      shape, shows selection and drag handles.
- [ ] 3.2 Toolbar: add table (with shape + default seats), delete, undo/redo, save. All
      bound to the machine.
- [ ] 3.3 Live preview of occupancy: a table with an open order shows occupied (reads the
      same command-center data source). This is a read overlay, not an editor feature.
- [ ] 3.4 Save writes through the Convex mutation; a save in flight disables the button and
      surfaces success/failure. On failure the working layout is unchanged.

## 4. Idempotent seed — capability `floor-plan`
- [ ] 4.1 `seedSeating` guards on `floorPlans` emptiness: query first, write only if empty.
      After the editor has saved once, the seed is a no-op forever.
- [ ] 4.2 Test: calling `seedSeating` twice yields the same floor and table count the
      second time (no duplicates).

## 5. QR bridge on the canvas — capability `floor-plan`
- [ ] 5.1 Each table on the canvas shows its active QR status (a dot: green = active,
      grey = none) and opens a small panel with the QR preview and a "rotate" action that
      calls the `qrCodes` mutation (owned by the `rotating-qr-codes` change — stub the call
      until that land, but wire the UI now).
- [ ] 5.2 The panel shows the token the QR encodes (masked) and the last-rotate time.

## 6. White-label tokens — capability `floor-plan`
- [ ] 6.1 `floorPlans` gains optional `venueName`, `floorLabel`, `tokenColor` columns
      (additive, nullable). Editor writes them; the guest tracker header reads `venueName`.
- [ ] 6.2 Test: a tracker surface renders the configured venue name; absent it falls back
      to a sensible default without crashing.

## 7. Verify — capability `floor-plan`
- [ ] 7.1 `pnpm check` green; all geometry, machine, and seed tests green.
- [ ] 7.2 Manual: draw a custom floor, place five tables, save, reload — the layout
      persists. Confirm the command center seating view matches without a redeploy.
- [ ] 7.3 Manual: run the seed twice against an empty DB; confirm one set of floors.
- [ ] 7.4 Hand over the editor URL — drag, undo, save behavior is a `REVIEW` sitting.
