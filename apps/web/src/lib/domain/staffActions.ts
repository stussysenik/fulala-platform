/**
 * What a staff member may do to an order right now — the one place the
 * lifecycle meets the role model.
 *
 * Nothing here is hand-listed. The moves come from `nextStatus`, which reads
 * `ALLOWED_TRANSITIONS` and walks past whatever states this order type skips,
 * so a retail pick ticket offers "ready" from `submitted` without a branch on
 * `orderType` anywhere in a component. The roles come from the same four tiers
 * the Convex guards use — this module owns them, `convex/auth.ts` re-exports
 * them, so the board and the server can never disagree about who may cancel.
 *
 * This is advisory: it decides what is *offered*. Every action still passes
 * `requireRole` on the server, which is the boundary.
 */
import { canTransitionForType, nextStatus, type OrderStatus } from './orderStateMachine';
import type { OrderType } from './orderType';
import type { PaymentStatus } from './orderPayments';

// ─── Role model ──────────────────────────────────────────────────────────────
// Four staff roles. `customer` is an anonymous session principal, NOT a role.
export const ROLES = ['owner', 'manager', 'waiter', 'kitchen'] as const;
export type Role = (typeof ROLES)[number];

/** Capability tiers. A tier lists every role allowed at that level. */
export const MANAGER_PLUS = ['owner', 'manager'] as const; // menu/tables/QR/displays, money, cancel
export const WAITER_PLUS = ['owner', 'manager', 'waiter'] as const; // order entry, service
export const KITCHEN_PLUS = ['owner', 'manager', 'waiter', 'kitchen'] as const; // the board
export const OWNER_ONLY = ['owner'] as const; // user/role management

// ─── Actions ─────────────────────────────────────────────────────────────────

/** The four things a row can offer. `cash` is the only one that isn't a move. */
export type ActionKind = 'advance' | 'complete' | 'cancel' | 'cash';

export type StaffAction = {
	kind: ActionKind;
	/** The lifecycle status this lands, or null for a money action. */
	to: OrderStatus | null;
	/** Destructive actions confirm before they fire. */
	destructive: boolean;
};

/** The tier each action answers to — the same tiers the mutations require. */
const REQUIRES: Record<ActionKind, readonly Role[]> = {
	advance: KITCHEN_PLUS, // kds:advance
	complete: KITCHEN_PLUS, // kds:complete
	cancel: MANAGER_PLUS, // orders:cancelOrder
	cash: MANAGER_PLUS, // paymentState:markCashPaid
};

export type ActionableOrder = {
	// Legacy orders predate the spine and may lack a type; default to dine_in
	// (the documented fallback) when deriving legal actions.
	orderType?: OrderType;
	state: OrderStatus;
	paymentStatus: PaymentStatus;
};

/**
 * Every action legal from this order's state for this role, in the order a
 * waiter reads a row: move it forward, take the money, then the destructive one
 * last.
 */
export function legalActions(order: ActionableOrder, role: Role): StaffAction[] {
	const actions: StaffAction[] = [];

	const forward = nextStatus(order.orderType ?? "dine_in", order.state);
	if (forward) {
		actions.push({
			kind: forward === 'completed' ? 'complete' : 'advance',
			to: forward,
			destructive: false,
		});
	}

	// Money is offered while it is still owed. A refund is not a board action —
	// it goes through the rail, not a button on a lane.
	if (order.paymentStatus === 'unpaid' || order.paymentStatus === 'partial') {
		actions.push({ kind: 'cash', to: null, destructive: false });
	}

	// Cancellation is offered wherever the machine still allows it — which is to
	// say, never once the food has been handed over. Asked, not listed.
	if (canTransitionForType(order.orderType ?? "dine_in", order.state, 'cancelled')) {
		actions.push({ kind: 'cancel', to: 'cancelled', destructive: true });
	}

	return actions.filter((a) => REQUIRES[a.kind].includes(role));
}
