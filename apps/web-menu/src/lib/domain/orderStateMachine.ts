/**
 * Order lifecycle state machine — the single source of truth for which
 * status moves are legal.
 *
 * Pattern: "functional core, imperative shell". This module is pure TS with
 * zero Convex/Svelte imports, so the same rules run in three places:
 *  - Convex `transitionOrder` mutation (authoritative enforcement)
 *  - the admin order board (hide/disable illegal actions)
 *  - unit tests (exhaustively, without a database)
 *
 * Lifecycle:
 *
 *   active ──▶ submitted ──▶ preparing ──▶ ready ──▶ served ──▶ completed
 *      │           │             │           │
 *      └───────────┴─────────────┴───────────┴──────────────▶ cancelled
 *
 * `active` is the customer's open cart; everything after `submitted` is
 * kitchen-side. `served` mirrors the server's terminal `kdsStatus` (food given
 * out) before a ticket is settled. `completed` and `cancelled` are terminal;
 * once `served`, an order is settled or refunded — never cancelled.
 *
 * The server stores this as a projection over two columns — `status`
 * (active/submitted/completed/cancelled) and `kdsStatus`
 * (preparing/ready/served) — so `projectStatus` below collapses the pair back
 * into one flat status for the rules to run against.
 */

import type { OrderType } from './orderType';

export type OrderStatus =
	| 'active'
	| 'submitted'
	| 'preparing'
	| 'ready'
	| 'served'
	| 'completed'
	| 'cancelled';

export const ORDER_STATUSES: readonly OrderStatus[] = [
	'active',
	'submitted',
	'preparing',
	'ready',
	'served',
	'completed',
	'cancelled',
];

/** The live kitchen columns, in board order. */
export const BOARD_STATUSES = ['submitted', 'preparing', 'ready'] as const;

/**
 * Adjacency map: every status lists the statuses it may move to.
 * Encoding transitions as data (instead of if/else chains) makes the rules
 * diffable, testable by iteration, and impossible to bypass piecemeal.
 */
export const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
	active: ['submitted', 'cancelled'],
	submitted: ['preparing', 'cancelled'],
	preparing: ['ready', 'cancelled'],
	ready: ['served', 'cancelled'],
	served: ['completed'],
	completed: [],
	cancelled: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
	return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Throws when a move is illegal — mutations call this so bad writes never happen. */
export function assertTransition(from: OrderStatus, to: OrderStatus): void {
	if (!canTransition(from, to)) {
		throw new Error(
			`Illegal order transition: ${from} → ${to}. Allowed from ${from}: ${
				ALLOWED_TRANSITIONS[from]?.join(', ') || '(none — terminal status)'
			}`
		);
	}
}

export function isTerminal(status: OrderStatus): boolean {
	return ALLOWED_TRANSITIONS[status].length === 0;
}

/**
 * States an order type never occupies. There is still ONE lifecycle — a type
 * may skip a state, never invent one (CANON law 5). `retail` is stock-limited,
 * not prep-limited: a pack of frozen dumplings is picked off a shelf, so it is
 * `ready` the instant it is submitted and never passes through `preparing`.
 */
export const SKIPPED_STATES: Record<OrderType, readonly OrderStatus[]> = {
	dine_in: [],
	preorder: [],
	delivery: [],
	retail: ['preparing'],
};

/** The next legal status for a type, skipping over any state it never occupies. */
export function nextStatus(
	orderType: OrderType,
	from: OrderStatus
): OrderStatus | null {
	const skipped = SKIPPED_STATES[orderType];
	let candidate = ALLOWED_TRANSITIONS[from]?.find((s) => s !== 'cancelled') ?? null;
	// Walk forward past every skipped state so `submitted → ready` is one move
	// for retail, and the intermediate is unreachable rather than merely unused.
	while (candidate && skipped.includes(candidate)) {
		candidate = ALLOWED_TRANSITIONS[candidate]?.find((s) => s !== 'cancelled') ?? null;
	}
	return candidate;
}

export function canTransitionForType(
	orderType: OrderType,
	from: OrderStatus,
	to: OrderStatus
): boolean {
	if (SKIPPED_STATES[orderType].includes(to)) return false;
	if (to === 'cancelled') return canTransition(from, to);
	return nextStatus(orderType, from) === to;
}

/** Throws when a move is illegal for this order type — the mutation's gate. */
export function assertTransitionForType(
	orderType: OrderType,
	from: OrderStatus,
	to: OrderStatus
): void {
	if (SKIPPED_STATES[orderType].includes(to)) {
		throw new Error(
			`Illegal order transition: ${orderType} orders never enter "${to}".`
		);
	}
	if (!canTransitionForType(orderType, from, to)) {
		throw new Error(
			`Illegal order transition: ${from} → ${to} for ${orderType}. ` +
				`Next from ${from}: ${nextStatus(orderType, from) ?? '(none — terminal status)'}`
		);
	}
}

/** Cancellations must carry a reason note; other moves don't. */
export function transitionRequiresNote(to: OrderStatus): boolean {
	return to === 'cancelled';
}

/** The server's coarse `status` column. */
export type StoredStatus = 'active' | 'submitted' | 'completed' | 'cancelled';
/** The server's kitchen-stage column (undefined == freshly submitted). */
export type StoredKdsStatus = 'preparing' | 'ready' | 'served' | null | undefined;

/**
 * Collapse the server's `(status, kdsStatus)` projection into one flat
 * lifecycle status the rules can act on. A `submitted` order is refined by its
 * kitchen stage — and because `kdsStatus` values (`preparing`/`ready`/`served`)
 * are exactly the flat names, that branch is a direct lift. This is the single
 * adapter between the stored shape and the state machine, used by the Convex
 * mutations to enforce transitions without reshaping the table.
 */
export function projectStatus(
	status: StoredStatus,
	kdsStatus?: StoredKdsStatus
): OrderStatus {
	if (status === 'submitted') return kdsStatus ?? 'submitted';
	return status;
}
