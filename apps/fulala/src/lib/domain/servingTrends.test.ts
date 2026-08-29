import { describe, it, expect } from 'vitest';
import {
	computeTrends,
	percentileMs,
	type OrderJourney,
} from './servingTrends';

// Minimal journey builder — only the fields a given test cares about.
function journey(p: Partial<OrderJourney>): OrderJourney {
	return {
		orderId: p.orderId ?? 'o',
		orderNumber: p.orderNumber ?? 'Q1',
		items: p.items ?? [],
		total: p.total ?? 0,
		submittedAt: p.submittedAt ?? null,
		submittedHour: p.submittedHour ?? null,
		readyAt: p.readyAt ?? null,
		servedAt: p.servedAt ?? null,
	};
}

const MIN = 60_000;

describe('percentileMs — nearest-rank', () => {
	it('returns the single value for one sample', () => {
		expect(percentileMs([5], 90)).toBe(5);
	});
	it('picks the p90 by nearest-rank on a sorted copy', () => {
		// 10 samples 1..10 → p90 nearest-rank index = ceil(0.9*10)-1 = 8 → value 9
		expect(percentileMs([10, 1, 9, 2, 8, 3, 7, 4, 6, 5], 90)).toBe(9);
	});
	it('is null for an empty set', () => {
		expect(percentileMs([], 90)).toBeNull();
	});
});

describe('computeTrends — kitchen speed (SLA)', () => {
	it('computes prep (submitted→ready) and handoff (ready→served) avg + p90', () => {
		const journeys = [
			journey({ submittedAt: 0, readyAt: 6 * MIN, servedAt: 8 * MIN }), // prep 6, handoff 2
			journey({ submittedAt: 0, readyAt: 10 * MIN, servedAt: 13 * MIN }), // prep 10, handoff 3
		];
		const t = computeTrends(journeys);
		expect(t.prep.count).toBe(2);
		expect(t.prep.avgMs).toBe(8 * MIN);
		expect(t.handoff.avgMs).toBe(2.5 * MIN);
	});

	it('ignores orders missing a stage timestamp (still in flight)', () => {
		const journeys = [
			journey({ submittedAt: 0, readyAt: 6 * MIN, servedAt: 8 * MIN }),
			journey({ submittedAt: 0, readyAt: null, servedAt: null }), // never reached ready
		];
		const t = computeTrends(journeys);
		expect(t.prep.count).toBe(1);
		expect(t.handoff.count).toBe(1);
	});

	it('surfaces the slowest-prep orders, longest first', () => {
		const journeys = [
			journey({ orderNumber: 'Q1', submittedAt: 0, readyAt: 5 * MIN }),
			journey({ orderNumber: 'Q2', submittedAt: 0, readyAt: 21 * MIN }),
			journey({ orderNumber: 'Q3', submittedAt: 0, readyAt: 12 * MIN }),
		];
		const t = computeTrends(journeys);
		expect(t.slowest.map((s) => s.orderNumber)).toEqual(['Q2', 'Q3', 'Q1']);
		expect(t.slowest[0].prepMs).toBe(21 * MIN);
	});
});

describe('computeTrends — demand & throughput', () => {
	it('counts orders and sums revenue', () => {
		const t = computeTrends([
			journey({ total: 348 }),
			journey({ total: 200 }),
		]);
		expect(t.orderCount).toBe(2);
		expect(t.totalRevenue).toBe(548);
	});

	it('buckets by submitted hour and finds the peak', () => {
		const t = computeTrends([
			journey({ submittedHour: 12 }),
			journey({ submittedHour: 12 }),
			journey({ submittedHour: 13 }),
		]);
		expect(t.peakHour).toBe(12);
		const noon = t.byHour.find((h) => h.hour === 12);
		expect(noon?.count).toBe(2);
	});

	it('aggregates top items by total quantity, descending', () => {
		const t = computeTrends([
			journey({ items: [{ name: 'Har Gow', quantity: 2 }, { name: 'Beef Noodle', quantity: 1 }] }),
			journey({ items: [{ name: 'Har Gow', quantity: 3 }] }),
		]);
		expect(t.topItems[0]).toEqual({ name: 'Har Gow', quantity: 5 });
		expect(t.topItems[1]).toEqual({ name: 'Beef Noodle', quantity: 1 });
	});
});

describe('computeTrends — empty input is well-defined', () => {
	it('returns zeroes and nulls, never throws', () => {
		const t = computeTrends([]);
		expect(t.orderCount).toBe(0);
		expect(t.totalRevenue).toBe(0);
		expect(t.peakHour).toBeNull();
		expect(t.prep.avgMs).toBeNull();
		expect(t.topItems).toEqual([]);
		expect(t.slowest).toEqual([]);
	});
});
