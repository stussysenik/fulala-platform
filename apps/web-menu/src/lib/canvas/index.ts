/**
 * Canvas engine — public surface.
 *
 * Architecture (artist ⟂ deliverable, frontend ⟂ backend):
 *
 *   ARTIST (Phase 2–3)            DELIVERABLE (Phase 3–4)
 *   ────────────────────         ─────────────────────────
 *   editor UI + tools            renderer (doc → pixels)
 *   selection / drag / resize    exporter (PNG / PDF)
 *   machine.ts  (phases)         data.ts     (MenuDataSource port)
 *          │                            │
 *          └──────── CanvasDoc ─────────┘   ← the only thing they share
 *                        │
 *                  store.ts (DocStore port) ── Convex adapter (Phase 5)
 *
 * Everything below is pure TS: the document model, the format library, the
 * typography engine, the phase machine, and the two ports. No Svelte, no
 * Convex — those plug in at the edges.
 */
export * from './formats';
export * from './typography';
export * from './document';
export * from './machine';
export * from './store';
export * from './data';
