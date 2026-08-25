import { describe, it, expect } from 'vitest';
import { legalActions, type ActionableOrder, type Role } from './staffActions';
import { ORDER_STATUSES } from './orderStateMachine';

const order = (o: Partial<ActionableOrder> = {}): ActionableOrder => ({
	orderType: 'dine_in',
	state: 'submitted',
	paymentStatus: 'unpaid',
	...o,
});

const kinds = (o: Partial<ActionableOrder>, role: Role) =>
	legalActions(order(o), role).map((a) => a.kind);

const targets = (o: Partial<ActionableOrder>, role: Role) =>
	legalActions(order(o), role).map((a) => a.to);

describe('legalActions — only what the state allows', () => {
	it('offers one forward move, and it is the next state, not any state', () => {
		expect(targets({ state: 'submitted', paymentStatus: 'paid' }, 'owner')).toEqual([
			'preparing',
			'cancelled',
		]);
	});

	it('a ready order offers no "start preparing"', () => {
		expect(targets({ state: 'ready', paymentStatus: 'paid' }, 'owner')).toEqual([
			'served',
			'cancelled',
		]);
	});

	it('a served order can only be completed — never cancelled', () => {
		expect(targets({ state: 'served', paymentStatus: 'paid' }, 'owner')).toEqual(['completed']);
	});

	it('a terminal order offers nothing at all', () => {
		expect(legalActions(order({ state: 'completed', paymentStatus: 'paid' }), 'owner')).toEqual(
			[]
		);
		expect(legalActions(order({ state: 'cancelled', paymentStatus: 'paid' }), 'owner')).toEqual(
			[]
		);
	});

	it('a retail pick ticket goes straight to ready — it has no preparing stage', () => {
		expect(targets({ orderType: 'retail', state: 'submitted', paymentStatus: 'paid' }, 'owner'))
			.toEqual(['ready', 'cancelled']);
	});

	it('never offers a status the order type skips, from any state', () => {
		for (const state of ORDER_STATUSES) {
			const offered = targets({ orderType: 'retail', state, paymentStatus: 'paid' }, 'owner');
			expect(offered).not.toContain('preparing');
		}
	});
});

describe('legalActions — only what the role allows', () => {
	it('a waiter gets no cancel', () => {
		expect(kinds({ state: 'preparing', paymentStatus: 'paid' }, 'waiter')).toEqual(['advance']);
		expect(kinds({ state: 'preparing', paymentStatus: 'paid' }, 'manager')).toEqual([
			'advance',
			'cancel',
		]);
	});

	it('a kitchen user gets no money action', () => {
		expect(kinds({ state: 'submitted', paymentStatus: 'unpaid' }, 'kitchen')).toEqual([
			'advance',
		]);
		expect(kinds({ state: 'submitted', paymentStatus: 'unpaid' }, 'manager')).toContain('cash');
	});

	it('a waiter gets no money action either — cash is a manager tier', () => {
		expect(kinds({ state: 'submitted', paymentStatus: 'unpaid' }, 'waiter')).not.toContain(
			'cash'
		);
	});

	it('every role may move a ticket forward — that is the board', () => {
		for (const role of ['owner', 'manager', 'waiter', 'kitchen'] as const) {
			expect(kinds({ state: 'preparing', paymentStatus: 'paid' }, role)).toContain('advance');
		}
	});
});

describe('legalActions — money', () => {
	it('offers cash while it is owed, and stops once it lands', () => {
		expect(kinds({ paymentStatus: 'unpaid' }, 'manager')).toContain('cash');
		expect(kinds({ paymentStatus: 'partial' }, 'manager')).toContain('cash');
		expect(kinds({ paymentStatus: 'paid' }, 'manager')).not.toContain('cash');
		expect(kinds({ paymentStatus: 'refunded' }, 'manager')).not.toContain('cash');
	});

	it('marks exactly the cancel action destructive', () => {
		const actions = legalActions(order({ paymentStatus: 'unpaid' }), 'owner');
		expect(actions.filter((a) => a.destructive).map((a) => a.kind)).toEqual(['cancel']);
	});
});
