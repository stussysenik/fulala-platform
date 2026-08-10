/**
 * Ticket workflow — the pure status machine for restaurant work tracking.
 *
 * A ticket is a unit of work (a repair, a deep-clean, a stock count, a complaint). Its
 * status moves through a small, explicit workflow. The rules live here — pure, no Convex,
 * no clock — so the mutation guards (`convex/tickets.ts`) and the tests prove the same
 * logic. A transition not listed in `legalTransitions` is illegal and must be rejected;
 * this module is the single source of what "allowed" means.
 *
 * Main line:        open → in_progress → done
 * Branches:         (any non-terminal) → blocked → in_progress
 *                   (any non-terminal) → cancelled
 * Reopen:           done → open
 */

export type TicketStatus = 'open' | 'in_progress' | 'done' | 'blocked' | 'cancelled';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketArea = 'kitchen' | 'front_of_house' | 'bar' | 'delivery' | 'maintenance' | 'admin';

export const STATUS = {
	open: 'open',
	in_progress: 'in_progress',
	done: 'done',
	blocked: 'blocked',
	cancelled: 'cancelled',
} as const satisfies Record<string, TicketStatus>;

export const PRIORITY = {
	low: 'low',
	medium: 'medium',
	high: 'high',
	urgent: 'urgent',
} as const satisfies Record<string, TicketPriority>;

export const AREA = {
	kitchen: 'kitchen',
	front_of_house: 'front_of_house',
	bar: 'bar',
	delivery: 'delivery',
	maintenance: 'maintenance',
	admin: 'admin',
} as const satisfies Record<string, TicketArea>;

export const ALL_STATUSES: readonly TicketStatus[] = [STATUS.open, STATUS.in_progress, STATUS.done, STATUS.blocked, STATUS.cancelled];
export const ALL_PRIORITIES: readonly TicketPriority[] = [PRIORITY.low, PRIORITY.medium, PRIORITY.high, PRIORITY.urgent];
export const ALL_AREAS: readonly TicketArea[] = [AREA.kitchen, AREA.front_of_house, AREA.bar, AREA.delivery, AREA.maintenance, AREA.admin];

/** The two states a ticket never leaves (cancelled can be a end-state; done reopens). */
export function isTerminal(status: TicketStatus): boolean {
	return status === STATUS.cancelled;
}

/** Every status a ticket may legally move *from* `from`. */
export function legalTransitions(from: TicketStatus): TicketStatus[] {
	switch (from) {
		case STATUS.open:
			return [STATUS.in_progress, STATUS.blocked, STATUS.cancelled];
		case STATUS.in_progress:
			return [STATUS.open, STATUS.blocked, STATUS.done, STATUS.cancelled];
		case STATUS.blocked:
			return [STATUS.in_progress, STATUS.open, STATUS.cancelled];
		case STATUS.done:
			return [STATUS.open, STATUS.cancelled];
		case STATUS.cancelled:
			return [STATUS.open];
	}
}

/**
 * Throw if `from → to` is not a legal transition. Returns the destination on success so a
 * caller can write `status = assertTransition(status, to)`. A mis-called transition must
 * never silently corrupt state.
 */
export function assertTransition(from: TicketStatus, to: TicketStatus): TicketStatus {
	if (from === to) return to;
	const allowed = legalTransitions(from);
	if (!allowed.includes(to)) {
		throw new Error(`Illegal ticket transition: ${from} → ${to} (allowed: ${allowed.join(', ')})`);
	}
	if (isTerminal(from) && from !== STATUS.cancelled) {
		// Only cancelled is truly terminal; done reopens. Kept for explicitness.
	}
	return to;
}

/** A freshly created ticket — open, no assignee yet. */
export function defaultNewTicket(): { status: TicketStatus } {
	return { status: STATUS.open };
}
