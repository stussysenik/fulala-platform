<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->

## Project Stack
- **Frontend:** Nuxt 4 / Vue 3, UnoCSS, TypeScript strict
- **Backend:** Convex (queries, mutations, actions — always read guidelines.md)
- **Canvas:** `apps/canvas-builder` — Konva-based editor, section-config draft/published split
- **TV display:** `apps/web-menu` — fullscreen 1080×1920, bento grid layout
- **Deployments:** MENU-PROD (`cheery-setter-27`), UNIFIED-DEV (`befitting-woodpecker-912`) — never seed or push to prod

## Engineering Principles (project-scoped)

### Before touching code
- Read `convex/_generated/ai/guidelines.md` for any Convex change.
- Grep for existing patterns before writing new logic (`DRY by proof`).
- Check which Convex deployment a change targets — dev vs prod.

### Atomic diffs
- Target `<100 LOC` per change. Larger = decompose into OpenSpec tasks.
- Surgical: touch only the files the task requires.

### Binary truth
- `npx convex dev` must be running for function changes to deploy.
- TypeScript errors must be zero before claiming a task done.
- For TV/display changes: verify in the browser at the actual 1080×1920 viewport.

### OpenSpec workflow
- Non-trivial work lives in `openspec/changes/`. Apply tasks sequentially, mark `[x]` on completion.
- Brownfield changes require a repro check (before/after screenshot or test).
