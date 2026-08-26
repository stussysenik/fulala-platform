/**
 * rotation.ts — the pure core of QR rotation (capability `qr-rotation`).
 *
 * A table's code rotates when its age reaches the interval; the boundary is
 * inclusive (`>=`). No DB, no clock: the active code and `now` are injected,
 * so every rule here is a pure function of its arguments.
 *
 * A table with NO active code is not a rotation — issuing the first code is
 * provisioning (bulkGenerate / dashboard "issue"), so `shouldRotate(null)` is
 * false and the countdown is meaningless (`Infinity`).
 */

export const DEFAULT_ROTATION_INTERVAL_MS = 24 * 60 * 60 * 1000;

/** Sane floor — faster rotation churns reprints and buys no security. */
export const MIN_ROTATION_INTERVAL_MS = 60 * 60 * 1000;

/** The slice of a `qrCodes` row the guard needs. */
export interface ActiveCodeAge {
	readonly createdAt?: number;
}

/** Reject out-of-range intervals at the settings boundary. */
export function isValidInterval(intervalMs: number): boolean {
	return Number.isFinite(intervalMs) && intervalMs >= MIN_ROTATION_INTERVAL_MS;
}

/** Age of the active code at `now`; a missing code never rotates (∞). */
export function codeAge(activeCode: ActiveCodeAge | null | undefined, now: number): number {
	if (!activeCode || typeof activeCode.createdAt !== 'number') return Number.POSITIVE_INFINITY;
	return Math.max(0, now - activeCode.createdAt);
}

export function shouldRotate(
	activeCode: ActiveCodeAge | null | undefined,
	intervalMs: number,
	now: number
): boolean {
	if (!activeCode || typeof activeCode.createdAt !== 'number') return false;
	return now - activeCode.createdAt >= intervalMs;
}

/** Time until the next rotation; 0 once due, ∞ when there is no code yet. */
export function rotatesIn(
	activeCode: ActiveCodeAge | null | undefined,
	intervalMs: number,
	now: number
): number {
	if (!activeCode || typeof activeCode.createdAt !== 'number') return Number.POSITIVE_INFINITY;
	return Math.max(0, intervalMs - (now - activeCode.createdAt));
}
