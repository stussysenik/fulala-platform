import { describe, it, expect } from 'vitest';
import {
	generateSlots,
	remainingKitchen,
	remainingTables,
	calendarForRange,
	slotKey,
	type ScheduleConfig,
	type Committed,
	type Slot,
} from './slots';

const at = (time: string): number => {
	const [h, m] = time.split(':').map(Number);
	return h * 60 + m;
};

/** A 11:00–22:00, 30-minute slot restaurant with kitchen for 10 orders and 5 tables. */
function cfg(overrides: Partial<ScheduleConfig> = {}): ScheduleConfig {
	return {
		open: '11:00',
		close: '22:00',
		slotMinutes: 30,
		closedDates: new Set(),
		capacity: { kitchen: { maxOrders: 10 }, totalTables: 5 },
		...overrides,
	};
}

function emptyCommitted(): Committed {
	return { orders: new Map(), reservations: new Map() };
}

function committed(c: {
	orders?: Record<string, number>;
	reservations?: Record<string, number>;
}): Committed {
	return {
		orders: new Map(Object.entries(c.orders ?? {})),
		reservations: new Map(Object.entries(c.reservations ?? {})),
	};
}

describe('slotKey', () => {
	it('is stable and unique per date+time', () => {
		expect(slotKey({ date: '2026-08-15', time: '18:00' })).toBe('2026-08-15T18:00');
		expect(slotKey({ date: '2026-08-15', time: '18:00' })).not.toBe(
			slotKey({ date: '2026-08-15', time: '18:30' })
		);
	});
});

describe('generateSlots', () => {
	it('produces one slot per step from open up to but not past close', () => {
		const slots = generateSlots('2026-08-15', cfg());
		// 11:00..21:30 in 30-min steps = 22 start times.
		expect(slots).toHaveLength(22);
		expect(slots[0]).toEqual({ date: '2026-08-15', time: '11:00' });
		expect(slots[slots.length - 1]).toEqual({ date: '2026-08-15', time: '21:30' });
	});

	it('yields nothing for a closed day', () => {
		expect(generateSlots('2026-01-01', cfg({ closedDates: new Set(['2026-01-01']) }))).toEqual(
			[]
		);
	});

	it('formats single-digit hours and minutes with leading zeros', () => {
		const slots = generateSlots('2026-08-15', cfg({ open: '09:00', close: '10:00', slotMinutes: 15 }));
		expect(slots.map((s) => s.time)).toEqual(['09:00', '09:15', '09:30', '09:45']);
	});

	it('counts the same slots on a DST day as any other — pure string math, no zone drift', () => {
		// 2026-03-29 is the EU spring-forward day; 2026-10-25 fall-back. Neither changes the count.
		const normal = generateSlots('2026-08-15', cfg()).length;
		const spring = generateSlots('2026-03-29', cfg()).length;
		const autumn = generateSlots('2026-10-25', cfg()).length;
		expect(spring).toBe(normal);
		expect(autumn).toBe(normal);
	});
});

describe('remainingKitchen', () => {
	const slot: Slot = { date: '2026-08-15', time: '18:00' };

	it('equals the configured maximum when nothing is committed', () => {
		expect(remainingKitchen(slot, emptyCommitted(), cfg())).toBe(10);
	});

	it('drops by the committed order count', () => {
		expect(
			remainingKitchen(slot, committed({ orders: { '2026-08-15T18:00': 7 } }), cfg())
		).toBe(3);
	});

	it('never goes negative — ten committed on a ten-order slot leaves zero, not -1', () => {
		expect(
			remainingKitchen(slot, committed({ orders: { '2026-08-15T18:00': 11 } }), cfg())
		).toBe(0);
	});

	it('a reservation without an order does not consume kitchen capacity', () => {
		expect(
			remainingKitchen(
				slot,
				committed({ reservations: { '2026-08-15T18:00': 4 } }),
				cfg()
			)
		).toBe(10);
	});
});

describe('remainingTables', () => {
	const slot: Slot = { date: '2026-08-15', time: '18:00' };

	it('equals the total table inventory when nothing is held', () => {
		expect(remainingTables(slot, emptyCommitted(), cfg())).toBe(5);
	});

	it('drops by the number of held/confirmed reservations', () => {
		expect(
			remainingTables(slot, committed({ reservations: { '2026-08-15T18:00': 3 } }), cfg())
		).toBe(2);
	});

	it('never goes negative', () => {
		expect(
			remainingTables(slot, committed({ reservations: { '2026-08-15T18:00': 8 } }), cfg())
		).toBe(0);
	});

	it('an order without a reservation does not consume a table', () => {
		expect(
			remainingTables(slot, committed({ orders: { '2026-08-15T18:00': 4 } }), cfg())
		).toBe(5);
	});
});

describe('shared capacity — preorder and reservation draw from one truth', () => {
	const slot: Slot = { date: '2026-08-15', time: '18:00' };

	it('a preorder and a reservation together cannot exceed kitchen capacity', () => {
		// 8 paid preorders committed; kitchen max is 10.
		const c = committed({ orders: { '2026-08-15T18:00': 8 } });
		expect(remainingKitchen(slot, c, cfg())).toBe(2);
		// A reserve-and-prepay order also draws kitchen: only 2 more of EITHER kind fit.
		expect(remainingKitchen(slot, { ...c, orders: new Map([['2026-08-15T18:00', 10]]) }, cfg())).toBe(0);
	});

	it('a full kitchen blocks both preorders and reservations', () => {
		const full = committed({
			orders: { '2026-08-15T18:00': 10 },
			reservations: { '2026-08-15T18:00': 1 },
		});
		expect(remainingKitchen(slot, full, cfg())).toBe(0);
		expect(remainingTables(slot, full, cfg())).toBe(4); // tables still free
	});

	it('a full house of tables with an open kitchen blocks reservations, not preorders', () => {
		const full = committed({ reservations: { '2026-08-15T18:00': 5 } });
		expect(remainingTables(slot, full, cfg())).toBe(0);
		expect(remainingKitchen(slot, full, cfg())).toBe(10); // kitchen untouched
	});
});

describe('calendarForRange', () => {
	it('projects a closed day with no slots and closed: true', () => {
		const cal = calendarForRange(
			'2026-01-01',
			'2026-01-01',
			cfg({ closedDates: new Set(['2026-01-01']) }),
			emptyCommitted()
		);
		expect(cal).toHaveLength(1);
		expect(cal[0].closed).toBe(true);
		expect(cal[0].slots).toEqual([]);
	});

	it('marks a full slot as unavailable and decrements remaining counts as holds land', () => {
		const base = calendarForRange(
			'2026-08-15',
			'2026-08-15',
			cfg({ capacity: { kitchen: { maxOrders: 2 }, totalTables: 1 } }),
			emptyCommitted()
		);
		const evening = base[0].slots.find((s) => s.time === '18:00')!;
		expect(evening.available).toBe(true);
		expect(evening.remainingKitchen).toBe(2);
		expect(evening.remainingTables).toBe(1);

		// One reserve-and-paid order + one reservation land: both capacities now full.
		const filled = calendarForRange(
			'2026-08-15',
			'2026-08-15',
			cfg({ capacity: { kitchen: { maxOrders: 2 }, totalTables: 1 } }),
			committed({ orders: { '2026-08-15T18:00': 2 }, reservations: { '2026-08-15T18:00': 1 } })
		);
		const filledEvening = filled[0].slots.find((s) => s.time === '18:00')!;
		expect(filledEvening.remainingKitchen).toBe(0);
		expect(filledEvening.remainingTables).toBe(0);
		expect(filledEvening.available).toBe(false);
	});

	it('returns one day per date in the range, each carrying its own slot list', () => {
		const cal = calendarForRange('2026-08-15', '2026-08-17', cfg(), emptyCommitted());
		expect(cal.map((d) => d.date)).toEqual(['2026-08-15', '2026-08-16', '2026-08-17']);
		expect(cal.every((d) => d.slots.length === 22)).toBe(true);
	});
});
