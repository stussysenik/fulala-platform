/**
 * How a row on the command center reads its own clock.
 *
 * The board sorts by when an order must be READY (`dueAt`, CANON law 7). Urgency
 * is that same number said in words, so a waiter crossing the room knows what to
 * pick up without reading four timestamps.
 *
 * The bands are cut from the prep lead window — the same `leadMinutes` the
 * kitchen board holds preorders with (`kitchenHoldState`), so the two surfaces
 * cannot disagree about what "coming up" means:
 *
 * - `later`   — outside the lead window; the kitchen has not been shown it yet.
 * - `soon`    — the first half of the window: it is coming.
 * - `now`     — the second half: it should be in a pan or in a hand.
 * - `overdue` — past its promise. Sorts first, and says so in text.
 */
export type Urgency = 'later' | 'soon' | 'now' | 'overdue';

/** Board order: overdue first, then the closest promise. */
export const URGENCY_RANK: Record<Urgency, number> = {
	overdue: 0,
	now: 1,
	soon: 2,
	later: 3
};

/**
 * When the guest actually expects it.
 *
 * A dine-in order is due the moment it is typed (`dueAt === createdAt`, D15) —
 * "as soon as you can". Read literally that makes every walk-in overdue one
 * second after it arrives, which would train a waiter to ignore the word. The
 * kitchen's own window is the promise for an as-soon-as-possible order: it is
 * late when it has taken longer than the lead time, not when it was ordered.
 *
 * Timed orders (preorder, delivery, retail collection) name their own promise
 * and are returned untouched. Nothing here branches on `orderType` — the shape
 * of the two timestamps says which kind of promise it is.
 *
 * The board still SORTS by `dueAt`, so a walk-in stays ahead of a preorder due
 * later; only the urgency band asks "are we late?".
 */
export function promisedAt(dueAt: number, createdAt: number, leadMinutes: number): number {
	return dueAt <= createdAt ? createdAt + leadMinutes * 60_000 : dueAt;
}

export function urgencyOf(dueAt: number, now: number, leadMinutes: number): Urgency {
	const remaining = dueAt - now;
	if (remaining < 0) return 'overdue';
	const lead = leadMinutes * 60_000;
	if (remaining > lead) return 'later';
	return remaining * 2 > lead ? 'soon' : 'now';
}
