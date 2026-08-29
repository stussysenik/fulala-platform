import { describe, it, expect } from 'vitest';
import { summariseDay, bandRows, type OpenRow, type MoneyRow, type ServerRow } from './board';

const NOW = 1_700_000_000_000;
const MIN = 60_000;

function open(partial: Partial<OpenRow> = {}): OpenRow {
	return { dueAt: NOW + 5 * MIN, urgency: 'now', ...partial };
}
function money(partial: Partial<MoneyRow> = {}): MoneyRow {
	return { total: 100, paymentStatus: 'unpaid', cancelled: false, ...partial };
}

describe('summariseDay', () => {
	it('counts nothing when the day is empty', () => {
		expect(summariseDay([], [], NOW)).toEqual({
			open: 0,
			overdue: 0,
			dueWithinHour: 0,
			settledToday: 0,
			outstandingToday: 0
		});
	});

	it('counts open orders and separates overdue from upcoming', () => {
		const rows = [
			open({ dueAt: NOW - MIN, urgency: 'overdue' }),
			open({ dueAt: NOW + 10 * MIN, urgency: 'soon' }),
			open({ dueAt: NOW + 3 * 60 * MIN, urgency: 'later' })
		];
		const summary = summariseDay(rows, [], NOW);
		expect(summary.open).toBe(3);
		expect(summary.overdue).toBe(1);
		expect(summary.dueWithinHour).toBe(1);
	});

	it('does not count an overdue order as due within the hour', () => {
		const summary = summariseDay([open({ dueAt: NOW - MIN, urgency: 'overdue' })], [], NOW);
		expect(summary.overdue).toBe(1);
		expect(summary.dueWithinHour).toBe(0);
	});

	it('counts an order due exactly in one hour', () => {
		const summary = summariseDay([open({ dueAt: NOW + 60 * MIN, urgency: 'soon' })], [], NOW);
		expect(summary.dueWithinHour).toBe(1);
	});

	it('takes the row at its word on urgency rather than re-deriving it', () => {
		// A walk-in due a minute ago is not late — the board already banded it
		// against the kitchen window, and the strip must not disagree.
		const summary = summariseDay([open({ dueAt: NOW - MIN, urgency: 'now' })], [], NOW);
		expect(summary.overdue).toBe(0);
		expect(summary.dueWithinHour).toBe(1);
	});

	it('splits the day money into settled and outstanding', () => {
		const today = [
			money({ total: 250, paymentStatus: 'paid' }),
			money({ total: 180, paymentStatus: 'unpaid' }),
			money({ total: 90, paymentStatus: 'partial' })
		];
		const summary = summariseDay([], today, NOW);
		expect(summary.settledToday).toBe(250);
		expect(summary.outstandingToday).toBe(270);
	});

	it('owes nothing for a refunded or a cancelled order', () => {
		const today = [
			money({ total: 400, paymentStatus: 'refunded' }),
			money({ total: 300, cancelled: true }),
			money({ total: 500, paymentStatus: 'paid', cancelled: true })
		];
		const summary = summariseDay([], today, NOW);
		expect(summary.settledToday).toBe(0);
		expect(summary.outstandingToday).toBe(0);
	});

	it('counts money over the whole day, not only the open board', () => {
		const summary = summariseDay(
			[open({ dueAt: NOW })],
			[money({ total: 100 }), money({ total: 220, paymentStatus: 'paid' })],
			NOW
		);
		expect(summary.open).toBe(1);
		expect(summary.settledToday).toBe(220);
		expect(summary.outstandingToday).toBe(100);
	});
});

function server(partial: Partial<ServerRow> = {}): ServerRow {
	return {
		_id: 'o1',
		dailyNumber: 1,
		dayKey: '2026-08-01',
		channel: 'main',
		source: 'qr',
		orderType: 'preorder',
		fulfilment: 'eat_in',
		state: 'submitted',
		dueAt: NOW + 30 * MIN,
		createdAt: NOW - 5 * MIN,
		tableNumber: null,
		address: null,
		contact: null,
		total: 100,
		paymentStatus: 'unpaid',
		itemCount: 1,
		...partial
	};
}

describe('bandRows', () => {
	const LEAD = 20;

	it('bands a timed order against its own due time', () => {
		const [row] = bandRows([server({ dueAt: NOW + 5 * MIN })], NOW, LEAD);
		expect(row.promisedAt).toBe(NOW + 5 * MIN);
		expect(row.urgency).toBe('now');
	});

	it('does not call a walk-in overdue the second it is typed', () => {
		// dine_in is due on creation (dueAt === createdAt); the guest's promise is
		// the kitchen's own lead window, not the timestamp.
		const [row] = bandRows(
			[server({ orderType: 'dine_in', dueAt: NOW, createdAt: NOW })],
			NOW,
			LEAD
		);
		expect(row.urgency).not.toBe('overdue');
		expect(row.promisedAt).toBe(NOW + LEAD * MIN);
	});

	it('turns that same walk-in overdue once the window is spent', () => {
		const born = NOW - (LEAD + 1) * MIN;
		const [row] = bandRows(
			[server({ orderType: 'dine_in', dueAt: born, createdAt: born })],
			NOW,
			LEAD
		);
		expect(row.urgency).toBe('overdue');
	});

	it('sorts overdue first, then by the nearest due time', () => {
		const rows = bandRows(
			[
				// createdAt sits before every dueAt: these are timed orders, so the
				// promise is the due time itself (an ASAP order is the other case,
				// covered above).
				server({ _id: 'later', createdAt: NOW - 60 * MIN, dueAt: NOW + 3 * 60 * MIN }),
				server({ _id: 'late-a', createdAt: NOW - 60 * MIN, dueAt: NOW - 2 * MIN }),
				server({ _id: 'soon', createdAt: NOW - 60 * MIN, dueAt: NOW + 15 * MIN }),
				server({ _id: 'late-b', createdAt: NOW - 60 * MIN, dueAt: NOW - 9 * MIN })
			],
			NOW,
			LEAD
		);
		expect(rows.map((r) => r._id)).toEqual(['late-b', 'late-a', 'soon', 'later']);
	});

	it('lifts a late order above a walk-in that is older but still inside its window', () => {
		// The walk-in was typed 5 minutes ago (dueAt === createdAt, so its dueAt is
		// the EARLIER timestamp) and is not late yet; the preorder is 2 minutes
		// past its promise. Sorting on dueAt alone would put the walk-in first.
		const rows = bandRows(
			[
				server({ _id: 'walk-in', orderType: 'dine_in', createdAt: NOW - 5 * MIN, dueAt: NOW - 5 * MIN }),
				server({ _id: 'late-preorder', createdAt: NOW - 60 * MIN, dueAt: NOW - 2 * MIN })
			],
			NOW,
			LEAD
		);
		expect(rows.map((r) => r.urgency)).toEqual(['overdue', 'soon']);
		expect(rows.map((r) => r._id)).toEqual(['late-preorder', 'walk-in']);
	});

	it('leaves the rows it was given untouched', () => {
		const input = [server({ dueAt: NOW - MIN })];
		bandRows(input, NOW, LEAD);
		expect(input[0]).not.toHaveProperty('urgency');
	});
});
