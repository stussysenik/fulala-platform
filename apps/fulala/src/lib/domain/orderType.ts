/**
 * Order types — how an order ENTERS the restaurant.
 *
 * The axis this module owns is deliberately *not* the payment axis. An order
 * type says where the guest is and what the promise is; a tender (stripe /
 * qerko / cash) says how the money arrived. Nothing here branches on tender,
 * and nothing in `orderPayments` branches on order type. Keeping the two apart
 * is what stops the command center fragmenting into one flow per combination
 * (docs/DECISIONS.md D10–D15).
 *
 * Pure TS, zero Convex/Svelte imports — same rules run in the create mutation
 * (authoritative), in the guest form (early refusal), and in unit tests.
 */

import type { PaymentStatus } from './orderPayments';

export type OrderType = 'dine_in' | 'preorder' | 'delivery' | 'retail';

export const ORDER_TYPES: readonly OrderType[] = [
	'dine_in',
	'preorder',
	'delivery',
	'retail',
];

/** Where the food is eaten. A flag on the order, never a fifth order type (D13). */
export type Fulfilment = 'eat_in' | 'takeaway';

/**
 * What each type assumes when the guest says nothing. `preorder` defaults to
 * eating in because the common case is booking a table's worth of food ahead;
 * the guest can still flip it to takeaway.
 */
export const DEFAULT_FULFILMENT: Record<OrderType, Fulfilment> = {
	dine_in: 'eat_in',
	preorder: 'eat_in',
	delivery: 'takeaway',
	retail: 'takeaway',
};

/**
 * Types whose fulfilment is physically fixed. A delivery cannot be eaten in —
 * asking for it is a client bug, and we refuse rather than silently correct so
 * the caller learns.
 */
const FORCED_FULFILMENT: Partial<Record<OrderType, Fulfilment>> = {
	delivery: 'takeaway',
};

/**
 * Pay-before-prepare. `dine_in` is exempt: the guest is sitting in the room and
 * settles after eating. Every remote type has the guest leaving with food (or
 * a courier carrying it), so the money lands first.
 */
export function requiresPaymentBeforePrepare(orderType: OrderType): boolean {
	return orderType !== 'dine_in';
}

/**
 * Is this order held back from the kitchen because the money is not in yet?
 *
 * The one place the type axis and the money axis meet, deliberately narrow:
 * a prepaid type is held at anything short of `paid` — `partial` and
 * `refunded` both mean the restaurant is out of pocket, so both hold. A
 * `dine_in` order is never held here; it is prepared and settled after.
 */
export function heldForPayment(
	orderType: OrderType,
	paymentStatus: PaymentStatus,
): boolean {
	return requiresPaymentBeforePrepare(orderType) && paymentStatus !== 'paid';
}

// ─── Validation ──────────────────────────────────────────────────────────────

export interface OrderContact {
	name: string;
	phone?: string;
	email?: string;
}

export interface OrderAddress {
	line1: string;
	city: string;
	postcode: string;
	note?: string;
}

/** What a caller offers at create time. Everything optional but the type and clock. */
export interface OrderShapeInput {
	orderType: OrderType;
	createdAt: number;
	tableId?: string;
	dueAt?: number;
	fulfilment?: Fulfilment;
	contact?: OrderContact;
	address?: OrderAddress;
}

/** What the server then stores — every spine field resolved and non-optional. */
export interface OrderShape {
	orderType: OrderType;
	fulfilment: Fulfilment;
	dueAt: number;
	tableId?: string;
	contact?: OrderContact;
	address?: OrderAddress;
}

export type OrderShapeErrorCode =
	| 'missing_field'
	| 'illegal_value'
	| 'due_in_past';

export interface OrderShapeError {
	code: OrderShapeErrorCode;
	/** Dotted path of the offending field — what the guest message points at. */
	field: string;
	/** Developer-facing; guest-facing copy is looked up from `code` + `field`. */
	message: string;
}

export type OrderShapeResult =
	| { ok: true; value: OrderShape }
	| { ok: false; error: OrderShapeError };

/**
 * Fields each type cannot do without. Encoded as data so a new order type is a
 * row here plus a translation, not a new branch in the mutation.
 */
const REQUIRED_FIELDS: Record<OrderType, readonly string[]> = {
	dine_in: ['tableId'],
	preorder: ['dueAt', 'contact'],
	delivery: ['dueAt', 'contact', 'contact.phone', 'address'],
	retail: ['contact'],
};

function fieldPresent(input: OrderShapeInput, path: string): boolean {
	switch (path) {
		case 'tableId':
			return typeof input.tableId === 'string' && input.tableId.length > 0;
		case 'dueAt':
			return typeof input.dueAt === 'number' && Number.isFinite(input.dueAt);
		case 'contact':
			return !!input.contact && input.contact.name.trim().length > 0;
		case 'contact.phone':
			return !!input.contact?.phone && input.contact.phone.trim().length > 0;
		case 'address':
			return !!input.address && input.address.line1.trim().length > 0;
		default:
			return false;
	}
}

function fail(
	code: OrderShapeErrorCode,
	field: string,
	message: string
): OrderShapeResult {
	return { ok: false, error: { code, field, message } };
}

/**
 * The one gate every order passes before a single price is computed. Returns a
 * typed error rather than throwing so the guest form and the mutation can share
 * it — the mutation turns a failure into a thrown ConvexError, the form into a
 * translated message under the offending input.
 */
export function validateOrderShape(input: OrderShapeInput): OrderShapeResult {
	const { orderType, createdAt } = input;

	if (!ORDER_TYPES.includes(orderType)) {
		return fail('illegal_value', 'orderType', `Unknown order type "${orderType}"`);
	}

	for (const path of REQUIRED_FIELDS[orderType]) {
		if (!fieldPresent(input, path)) {
			return fail('missing_field', path, `${orderType} requires ${path}`);
		}
	}

	const forced = FORCED_FULFILMENT[orderType];
	if (forced && input.fulfilment && input.fulfilment !== forced) {
		return fail(
			'illegal_value',
			'fulfilment',
			`${orderType} is always ${forced}, not ${input.fulfilment}`
		);
	}
	const fulfilment = forced ?? input.fulfilment ?? DEFAULT_FULFILMENT[orderType];

	// dine_in is due the moment it is placed — the guest is already sitting
	// down, so a client-supplied slot is meaningless and is discarded, not
	// rejected (a stale form field must not block a table's order).
	const dueAt = orderType === 'dine_in' ? createdAt : (input.dueAt ?? createdAt);
	if (dueAt < createdAt) {
		return fail('due_in_past', 'dueAt', `dueAt ${dueAt} precedes createdAt ${createdAt}`);
	}

	return {
		ok: true,
		value: {
			orderType,
			fulfilment,
			dueAt,
			tableId: input.tableId,
			contact: input.contact,
			address: input.address,
		},
	};
}

// ─── Kitchen hold ────────────────────────────────────────────────────────────

/**
 * `held`    — too far out; the kitchen must not see it yet.
 * `queued`  — inside the prep lead window; on the board, sorted by dueAt.
 * `overdue` — past its promise; the board surfaces it first.
 */
export type HoldState = 'held' | 'queued' | 'overdue';

/**
 * The rule that makes preorder possible: an order enters the queue exactly
 * `leadMinutes` before it is due, never earlier. Without it the kitchen sees a
 * 19:00 order at 11:00 and either cooks it cold or learns to ignore the board.
 */
export function kitchenHoldState(
	dueAt: number,
	now: number,
	leadMinutes: number
): HoldState {
	if (dueAt < now) return 'overdue';
	return dueAt - now > leadMinutes * 60_000 ? 'held' : 'queued';
}
