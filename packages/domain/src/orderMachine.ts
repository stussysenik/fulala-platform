/**
 * Order lifecycle — the single source of truth for which status moves are legal,
 * modelled as an XState machine (design D2). Illegal transitions are
 * unrepresentable: the same machine runs in the authoritative Convex mutation,
 * in the staff board (to hide/disable illegal actions), and in unit tests.
 *
 * Lifecycle (order-orchestration spec):
 *
 *   draft → submitted → confirmed → preparing → ready → served → completed
 *                                                  │
 *   (cancelled reachable from every pre-completion state)
 *
 * Two rules beyond raw adjacency:
 *  - **Takeout skips `served`.** There is no table-delivery step, so a settled
 *    takeout order may go `ready → completed` directly.
 *  - **Completion requires settlement.** `completed` is reachable only once the
 *    order is settled (payment captured OR explicitly pay-at-counter).
 *
 * Concurrency: every accepted event bumps `stateVersion`. The backend compares a
 * caller's expected version against this to reject stale writes (lost-update
 * protection); the machine just owns the counter.
 *
 * Supersedes `apps/web-menu/src/lib/domain/orderStateMachine.ts` (hand-rolled
 * adjacency, fewer states, no settlement gate, no XState).
 */

import { assign, setup } from 'xstate';

export type OrderStatus =
	| 'draft'
	| 'submitted'
	| 'confirmed'
	| 'preparing'
	| 'ready'
	| 'served'
	| 'completed'
	| 'cancelled';

export const ORDER_STATUSES: readonly OrderStatus[] = [
	'draft',
	'submitted',
	'confirmed',
	'preparing',
	'ready',
	'served',
	'completed',
	'cancelled',
];

/** The live kitchen columns, in board order. */
export const BOARD_STATUSES = ['submitted', 'confirmed', 'preparing', 'ready'] as const;

/** How an order was settled before it may complete. */
export type SettlementKind = 'paid' | 'pay-at-counter';

/** Where the order came from. */
export type OrderSource = 'qr' | 'online' | 'staff';
/** How it is delivered to the guest. */
export type Fulfillment = 'dine-in' | 'takeout';

export interface OrderContext {
	source: OrderSource;
	fulfillment: Fulfillment;
	/** True once payment is captured or pay-at-counter is recorded. */
	settled: boolean;
	settlement: SettlementKind | null;
	/** Optimistic-concurrency token; bumped on every accepted event. */
	stateVersion: number;
	/** Reason captured when cancelled (cancellations must carry a note). */
	cancelReason: string | null;
}

export interface OrderInput {
	source: OrderSource;
	fulfillment: Fulfillment;
}

export type OrderEvent =
	| { type: 'SUBMIT' }
	| { type: 'CONFIRM' }
	| { type: 'START_PREP' }
	| { type: 'MARK_READY' }
	| { type: 'SERVE' }
	| { type: 'COMPLETE' }
	| { type: 'CANCEL'; reason: string }
	| { type: 'SETTLE'; settlement: SettlementKind };

export const orderMachine = setup({
	types: {
		context: {} as OrderContext,
		events: {} as OrderEvent,
		input: {} as OrderInput,
	},
	guards: {
		/** Completion is gated on settlement (order-orchestration spec). */
		isSettled: ({ context }) => context.settled,
		/** Takeout has no table-delivery step, so `served` is auto-satisfied. */
		isSettledTakeout: ({ context }) => context.settled && context.fulfillment === 'takeout',
	},
	actions: {
		bump: assign({ stateVersion: ({ context }) => context.stateVersion + 1 }),
		recordSettlement: assign({
			settled: true,
			settlement: ({ event }) => (event.type === 'SETTLE' ? event.settlement : null),
		}),
		recordCancel: assign({
			cancelReason: ({ event }) => (event.type === 'CANCEL' ? event.reason : null),
		}),
	},
}).createMachine({
	id: 'order',
	initial: 'draft',
	context: ({ input }) => ({
		source: input.source,
		fulfillment: input.fulfillment,
		settled: false,
		settlement: null,
		stateVersion: 0,
		cancelReason: null,
	}),
	states: {
		draft: {
			on: {
				SUBMIT: { target: 'submitted', actions: 'bump' },
				SETTLE: { actions: ['recordSettlement', 'bump'] },
				CANCEL: { target: 'cancelled', actions: ['recordCancel', 'bump'] },
			},
		},
		submitted: {
			on: {
				CONFIRM: { target: 'confirmed', actions: 'bump' },
				SETTLE: { actions: ['recordSettlement', 'bump'] },
				CANCEL: { target: 'cancelled', actions: ['recordCancel', 'bump'] },
			},
		},
		confirmed: {
			on: {
				START_PREP: { target: 'preparing', actions: 'bump' },
				SETTLE: { actions: ['recordSettlement', 'bump'] },
				CANCEL: { target: 'cancelled', actions: ['recordCancel', 'bump'] },
			},
		},
		preparing: {
			on: {
				MARK_READY: { target: 'ready', actions: 'bump' },
				SETTLE: { actions: ['recordSettlement', 'bump'] },
				CANCEL: { target: 'cancelled', actions: ['recordCancel', 'bump'] },
			},
		},
		ready: {
			on: {
				SERVE: { target: 'served', actions: 'bump' },
				// Takeout auto-serves: a settled takeout order completes straight from ready.
				COMPLETE: { target: 'completed', guard: 'isSettledTakeout', actions: 'bump' },
				SETTLE: { actions: ['recordSettlement', 'bump'] },
				CANCEL: { target: 'cancelled', actions: ['recordCancel', 'bump'] },
			},
		},
		served: {
			on: {
				COMPLETE: { target: 'completed', guard: 'isSettled', actions: 'bump' },
				SETTLE: { actions: ['recordSettlement', 'bump'] },
				CANCEL: { target: 'cancelled', actions: ['recordCancel', 'bump'] },
			},
		},
		completed: { type: 'final' },
		cancelled: { type: 'final' },
	},
});

/**
 * Structural adjacency mirror of the machine, for board UIs that need "what
 * buttons should I show" without spinning up an actor. A test asserts this stays
 * in lock-step with `orderMachine`, so there is still one source of truth.
 *
 * Note: `ready → completed` is structurally legal here but additionally guarded
 * (takeout + settled) inside the machine — adjacency answers "could this ever be
 * legal", the machine answers "is it legal right now".
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
	draft: ['submitted', 'cancelled'],
	submitted: ['confirmed', 'cancelled'],
	confirmed: ['preparing', 'cancelled'],
	preparing: ['ready', 'cancelled'],
	ready: ['served', 'completed', 'cancelled'],
	served: ['completed', 'cancelled'],
	completed: [],
	cancelled: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
	return ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isTerminal(status: OrderStatus): boolean {
	return ORDER_TRANSITIONS[status].length === 0;
}

/** Cancellations must carry a reason note; other moves don't. */
export function transitionRequiresNote(to: OrderStatus): boolean {
	return to === 'cancelled';
}
