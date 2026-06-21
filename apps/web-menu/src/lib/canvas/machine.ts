/**
 * Editor finite-state machine — the discrete system that separates *what the
 * artist is doing* from *what the engine is producing*.
 *
 * The composer is never in an ambiguous in-between: it is in exactly one phase,
 * and only declared transitions are legal. UI binds declaratively to the phase
 * ("show the toolbar when `editing`", "lock the canvas while `exporting`")
 * instead of juggling a handful of independent booleans.
 *
 *   creating ──created──▶ editing ◀──edit── previewing
 *                           │  ▲               ▲   │
 *                     preview│  │edit     preview│  │export
 *                           ▼  │               │  ▼
 *                        previewing          exporting
 *                                               │
 *                           editing ◀─exportDone┘
 *
 * Pure: a transition is `(phase, event) → phase`. No Svelte, no side effects —
 * the Svelte store wrapper (Phase 2) drives this and reacts to it.
 */

export type EditorPhase = 'creating' | 'editing' | 'previewing' | 'exporting';

export type EditorEvent =
	| { type: 'created' }
	| { type: 'preview' }
	| { type: 'edit' }
	| { type: 'export' }
	| { type: 'exportDone' };

export const INITIAL_PHASE: EditorPhase = 'creating';

const TRANSITIONS: Record<EditorPhase, Partial<Record<EditorEvent['type'], EditorPhase>>> = {
	creating: { created: 'editing' },
	editing: { preview: 'previewing', export: 'exporting' },
	previewing: { edit: 'editing', export: 'exporting' },
	exporting: { exportDone: 'editing' },
};

/** The phase an event would move to, or `null` if the event is illegal here. */
export function nextPhase(phase: EditorPhase, event: EditorEvent): EditorPhase | null {
	return TRANSITIONS[phase][event.type] ?? null;
}

export function canTransition(phase: EditorPhase, event: EditorEvent): boolean {
	return nextPhase(phase, event) !== null;
}

/** Apply an event; illegal events are a no-op (the machine stays put). */
export function transition(phase: EditorPhase, event: EditorEvent): EditorPhase {
	return nextPhase(phase, event) ?? phase;
}

/** Is the canvas content frozen (no edits) in this phase? */
export function isLocked(phase: EditorPhase): boolean {
	return phase === 'previewing' || phase === 'exporting';
}
