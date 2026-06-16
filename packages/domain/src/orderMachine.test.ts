import { createActor } from 'xstate';
import { describe, expect, it } from 'vitest';
import {
	canTransition,
	isTerminal,
	ORDER_TRANSITIONS,
	orderMachine,
	transitionRequiresNote,
	type OrderInput,
} from './orderMachine.js';

const start = (input: OrderInput = { source: 'qr', fulfillment: 'dine-in' }) => {
	const actor = createActor(orderMachine, { input });
	actor.start();
	return actor;
};

describe('order lifecycle machine', () => {
	it('walks the canonical dine-in path to completed', () => {
		const a = start();
		a.send({ type: 'SUBMIT' });
		a.send({ type: 'CONFIRM' });
		a.send({ type: 'START_PREP' });
		a.send({ type: 'MARK_READY' });
		a.send({ type: 'SERVE' });
		expect(a.getSnapshot().value).toBe('served');
		a.send({ type: 'SETTLE', settlement: 'pay-at-counter' });
		a.send({ type: 'COMPLETE' });
		expect(a.getSnapshot().value).toBe('completed');
		expect(a.getSnapshot().status).toBe('done');
	});

	it('rejects illegal transitions (completed is terminal)', () => {
		const a = start({ source: 'staff', fulfillment: 'dine-in' });
		a.send({ type: 'SUBMIT' });
		a.send({ type: 'CONFIRM' });
		a.send({ type: 'START_PREP' });
		a.send({ type: 'MARK_READY' });
		a.send({ type: 'SERVE' });
		a.send({ type: 'SETTLE', settlement: 'paid' });
		a.send({ type: 'COMPLETE' });
		const versionAtDone = a.getSnapshot().context.stateVersion;
		a.send({ type: 'START_PREP' }); // illegal from completed
		expect(a.getSnapshot().value).toBe('completed');
		expect(a.getSnapshot().context.stateVersion).toBe(versionAtDone); // no write
	});

	it('refuses completion until settled', () => {
		const a = start();
		a.send({ type: 'SUBMIT' });
		a.send({ type: 'CONFIRM' });
		a.send({ type: 'START_PREP' });
		a.send({ type: 'MARK_READY' });
		a.send({ type: 'SERVE' });
		a.send({ type: 'COMPLETE' }); // not settled yet
		expect(a.getSnapshot().value).toBe('served'); // refused
		a.send({ type: 'SETTLE', settlement: 'paid' });
		a.send({ type: 'COMPLETE' });
		expect(a.getSnapshot().value).toBe('completed');
	});

	it('auto-serves takeout: settled order completes straight from ready', () => {
		const a = start({ source: 'online', fulfillment: 'takeout' });
		a.send({ type: 'SUBMIT' });
		a.send({ type: 'CONFIRM' });
		a.send({ type: 'START_PREP' });
		a.send({ type: 'MARK_READY' });
		a.send({ type: 'SETTLE', settlement: 'paid' });
		a.send({ type: 'COMPLETE' }); // skips `served`
		expect(a.getSnapshot().value).toBe('completed');
	});

	it('does not let an UNsettled takeout order skip from ready to completed', () => {
		const a = start({ source: 'online', fulfillment: 'takeout' });
		a.send({ type: 'SUBMIT' });
		a.send({ type: 'CONFIRM' });
		a.send({ type: 'START_PREP' });
		a.send({ type: 'MARK_READY' });
		a.send({ type: 'COMPLETE' }); // not settled
		expect(a.getSnapshot().value).toBe('ready');
	});

	it('cancels with a recorded reason and bumps version on every accepted event', () => {
		const a = start();
		a.send({ type: 'SUBMIT' }); // v1
		a.send({ type: 'CONFIRM' }); // v2
		a.send({ type: 'CANCEL', reason: 'guest left' }); // v3
		const snap = a.getSnapshot();
		expect(snap.value).toBe('cancelled');
		expect(snap.context.cancelReason).toBe('guest left');
		expect(snap.context.stateVersion).toBe(3);
	});

	it('exposes structural helpers that match the machine edges', () => {
		expect(canTransition('ready', 'served')).toBe(true);
		expect(canTransition('ready', 'completed')).toBe(true); // guarded, but structurally legal
		expect(canTransition('completed', 'preparing')).toBe(false);
		expect(isTerminal('completed')).toBe(true);
		expect(isTerminal('cancelled')).toBe(true);
		expect(isTerminal('ready')).toBe(false);
		expect(transitionRequiresNote('cancelled')).toBe(true);
		expect(transitionRequiresNote('completed')).toBe(false);
		// every non-terminal state can reach cancelled
		for (const [from, tos] of Object.entries(ORDER_TRANSITIONS)) {
			if (from !== 'completed' && from !== 'cancelled') {
				expect(tos).toContain('cancelled');
			}
		}
	});
});
