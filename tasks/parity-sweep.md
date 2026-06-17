# Parity Sweep + Guard + Build

Goal: bring `apps/web-site` and `apps/web-menu` to 1:1 visual parity with their
source-of-truth repos (accepting content edits + new features), with **no visual
regressions** — then keep layering improvements. Evidence-first, preserve current
systems, careful with databases/backend.

## Sources of truth (read-only references)
- web-site ⟷ `~/Library/Mobile Documents/com~apple~CloudDocs/Desktop/fulala.cz/fulala-public` (stussysenik/fulala.cz @ main 82f7ef4)
- web-menu ⟷ `/Users/senik/fulala-live-menu` (stussysenik/fulala-live-menu @ main b3a639e)

## Method
Source-diff sweep. For every reference file, diff against monorepo counterpart and
classify each divergence:
- **I** = intentional content edit (keep)
- **F** = new/improved feature or unification refactor (keep)
- **R** = unintended visual/section regression (FIX to match reference)
Output = parity ledger (route/component × verdict + evidence).

## Plan
- [ ] Sweep web-site routes (ledger slice A)
- [ ] Sweep web-site lib/components (ledger slice B)
- [ ] Sweep web-menu routes + lib (ledger slice C)
- [ ] Consolidate ledger; present to owner for review (evidence)  ← approval gate
- [ ] Fix confirmed regressions (R) conservatively
- [ ] Visually verify diverging pages on running monorepo apps (web-site 127.0.0.1:5181)
- [ ] Resume feature build (hero identity, dev launcher, command palette, …)

## Notes
- Known intentional divergence so far: home `/+page.svelte` (+22/-7) = hero/dev-launcher/command-palette.
- menu/story/Navigation verified byte-identical at source level.
- Backend/convex moved to `packages/backend`; import-path changes = F (unification), not R.

## Review
(to be filled after sweep)
