/**
 * Edit history — in-session undo/redo for the canvas editor.
 *
 * A small past/present/future stack of immutable document snapshots. The editor
 * owns the live `doc`; this store only *records* it. Every mutation in
 * CanvasEditor funnels through `commit()`, so `commit()` is the single place
 * that calls {@link CanvasHistory.push}. Undo/redo hand a prior snapshot back to
 * the editor, which assigns it to `doc` directly (bypassing `commit`, so a
 * restore is not itself recorded).
 *
 * Coalescing: a continuous gesture (a drag, a burst of typing into one field)
 * should be ONE undo step, not one per intermediate value. The caller tags such
 * pushes with a stable `coalesceKey` (`drag:<id>`, `field:<id>.<path>`);
 * consecutive pushes sharing a key replace the present instead of archiving it.
 *
 * Pure TS + a Svelte store for `canUndo`/`canRedo`. No Date.now / Math.random —
 * stays replay-safe and test-stable, same idiom as document.ts.
 */
import { writable, type Readable } from 'svelte/store';

export interface HistoryState {
	canUndo: boolean;
	canRedo: boolean;
	/** Depth of the undo stack — handy for debugging / a "N steps" readout. */
	depth: number;
}

export interface CanvasHistory<T> extends Readable<HistoryState> {
	/** Record a new snapshot. Same `coalesceKey` as the previous push folds in. */
	push(snapshot: T, coalesceKey?: string): void;
	/** Step back; returns the restored snapshot, or null if nothing to undo. */
	undo(): T | null;
	/** Step forward; returns the restored snapshot, or null if nothing to redo. */
	redo(): T | null;
	/**
	 * End the current gesture so the next push starts a fresh undo step even if
	 * it reuses the same `coalesceKey` (call on pointer-up / field blur).
	 */
	seal(): void;
	/** Re-seed the history with a fresh baseline (e.g. after loading a doc). */
	reset(snapshot: T): void;
}

/** Default cap so a long session never grows memory without bound. */
const DEFAULT_LIMIT = 100;

function clone<T>(value: T): T {
	return structuredClone(value);
}

export function createHistory<T>(initial: T, limit = DEFAULT_LIMIT): CanvasHistory<T> {
	let past: T[] = [];
	let present: T = clone(initial);
	let future: T[] = [];
	// Key of the gesture that produced `present`; null means "discrete step".
	let lastKey: string | null = null;

	const state = writable<HistoryState>({ canUndo: false, canRedo: false, depth: 0 });
	const sync = () =>
		state.set({ canUndo: past.length > 0, canRedo: future.length > 0, depth: past.length });

	return {
		subscribe: state.subscribe,

		push(snapshot: T, coalesceKey?: string) {
			const next = clone(snapshot);
			// Fold a continuous gesture into the current step.
			if (coalesceKey != null && coalesceKey === lastKey) {
				present = next;
				// A new edit always invalidates any redo branch.
				if (future.length) future = [];
				sync();
				return;
			}
			past.push(present);
			if (past.length > limit) past.shift();
			present = next;
			future = [];
			lastKey = coalesceKey ?? null;
			sync();
		},

		undo(): T | null {
			if (past.length === 0) return null;
			future.unshift(present);
			present = past.pop() as T;
			// After a restore, the next edit must start a fresh step (no fold-in).
			lastKey = null;
			sync();
			return clone(present);
		},

		redo(): T | null {
			if (future.length === 0) return null;
			past.push(present);
			present = future.shift() as T;
			lastKey = null;
			sync();
			return clone(present);
		},

		seal() {
			lastKey = null;
		},

		reset(snapshot: T) {
			past = [];
			present = clone(snapshot);
			future = [];
			lastKey = null;
			sync();
		},
	};
}
