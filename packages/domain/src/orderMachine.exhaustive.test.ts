/**
 * Exhaustive order-machine legality (spec: commerce-verification — "Exhaustive
 * state-machine legality"). Where `orderMachine.test.ts` checks representative
 * paths, this enumerates the FULL cartesian product of (from, to) states and
 * asserts the live XState machine agrees with the structural adjacency mirror
 * (`ORDER_TRANSITIONS`) for EVERY pair — so no illegal transition can slip
 * through, and every legal one is reachable from its precondition.
 *
 * It also pins the settlement gate: `completed` is reachable only once settled,
 * and `ready → completed` is takeout-only.
 */
import { createActor, type Actor } from 'xstate';
import { describe, expect, it } from 'vitest';
import {
	orderMachine,
	ORDER_STATUSES,
	ORDER_TRANSITIONS,
	canTransition,
	type Fulfillment,
	type OrderEvent,
	type OrderStatus,
} from './orderMachine.js';

/** Event that, from the correct precondition, targets each state. */
const EVENT_TO: Partial<Record<OrderStatus, OrderEvent>> = {
	submitted: { type: 'SUBMIT' },
	confirmed: { type: 'CONFIRM' },
	preparing: { type: 'START_PREP' },
	ready: { type: 'MARK_READY' },
	served: { type: 'SERVE' },
	completed: { type: 'COMPLETE' },
	cancelled: { type: 'CANCEL', reason: 'test' },
};

/** Minimal legal event sequence from `draft` to each non-terminal state. */
const PATH_TO: Record<OrderStatus, OrderEvent[]> = {
	draft: [],
	submitted: [{ type: 'SUBMIT' }],
	confirmed: [{ type: 'SUBMIT' }, { type: 'CONFIRM' }],
	preparing: [{ type: 'SUBMIT' }, { type: 'CONFIRM' }, { type: 'START_PREP' }],
	ready: [{ type: 'SUBMIT' }, { type: 'CONFIRM' }, { type: 'START_PREP' }, { type: 'MARK_READY' }],
	served: [
		{ type: 'SUBMIT' },
		{ type: 'CONFIRM' },
		{ type: 'START_PREP' },
		{ type: 'MARK_READY' },
		{ type: 'SERVE' },
	],
	completed: [], // terminal — never used as a `from`
	cancelled: [], // terminal — never used as a `from`
};

const NON_TERMINAL: OrderStatus[] = ['draft', 'submitted', 'confirmed', 'preparing', 'ready', 'served'];

function actorAt(from: OrderStatus, fulfillment: Fulfillment, settle: boolean): Actor<typeof orderMachine> {
	const actor = createActor(orderMachine, { input: { source: 'qr', fulfillment } });
	actor.start();
	for (const ev of PATH_TO[from]) actor.send(ev);
	if (settle) actor.send({ type: 'SETTLE', settlement: 'paid' });
	return actor;
}

describe('order machine — exhaustive (from,to) legality', () => {
	// Use takeout + settled so every structurally-legal edge (incl. ready→completed
	// and served→completed) is actually traversable; then assert the machine's
	// observed behavior equals the adjacency mirror for ALL pairs.
	for (const from of NON_TERMINAL) {
		for (const to of ORDER_STATUSES) {
			// A state-to-itself is not a transition (the adjacency mirror has no
			// self-loops); a no-op event would trivially leave us in `from`.
			if (from === to) continue;
			const expected = canTransition(from, to);
			it(`${from} → ${to} is ${expected ? 'LEGAL' : 'illegal'}`, () => {
				const actor = actorAt(from, 'takeout', true);
				const event = EVENT_TO[to];
				if (event) actor.send(event);
				const reached = (actor.getSnapshot().value as OrderStatus) === to;
				actor.stop();
				expect(reached).toBe(expected);
			});
		}
	}
});

describe('order machine — settlement gate', () => {
	it('refuses COMPLETE from served until settled', () => {
		const actor = actorAt('served', 'dine-in', false);
		actor.send({ type: 'COMPLETE' });
		expect(actor.getSnapshot().value).toBe('served');
		actor.send({ type: 'SETTLE', settlement: 'pay-at-counter' });
		actor.send({ type: 'COMPLETE' });
		expect(actor.getSnapshot().value).toBe('completed');
		actor.stop();
	});

	it('refuses COMPLETE from ready for an UNsettled takeout order', () => {
		const actor = actorAt('ready', 'takeout', false);
		actor.send({ type: 'COMPLETE' });
		expect(actor.getSnapshot().value).toBe('ready');
		actor.stop();
	});

	it('never lets a dine-in order complete straight from ready, even settled', () => {
		const actor = actorAt('ready', 'dine-in', true);
		actor.send({ type: 'COMPLETE' });
		// dine-in must go through `served`; ready→completed is takeout-only.
		expect(actor.getSnapshot().value).toBe('ready');
		actor.stop();
	});
});
