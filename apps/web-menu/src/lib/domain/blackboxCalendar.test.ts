import { describe, it, expect } from 'vitest';
import {
	generateCalendarMonths,
	parseAnalyticsQuery,
	filterByQuery,
	buildDaySummary,
	type BlackboxDayData,
	type AnalyticsFilter,
} from './blackboxCalendar';

describe('Blackbox Calendar & String Query Data Analytics Engine', () => {
	it('generates continuous calendar months starting from February 2026', () => {
		const months = generateCalendarMonths('2026-02-01', '2026-08-31');
		expect(months.length).toBe(7); // Feb, Mar, Apr, May, Jun, Jul, Aug
		expect(months[0].monthKey).toBe('2026-02');
		expect(months[0].days.length).toBe(28); // 2026 is not a leap year
		expect(months[0].days[0].dayKey).toBe('2026-02-01');
		expect(months[0].days[27].dayKey).toBe('2026-02-28');
		expect(months[6].monthKey).toBe('2026-08');
	});

	it('parses structured key-value queries and operator constraints from search strings', () => {
		const q1 = parseAnalyticsQuery('type:dine_in total>500 status:completed');
		expect(q1.orderType).toBe('dine_in');
		expect(q1.minTotal).toBe(500);
		expect(q1.status).toBe('completed');

		const q2 = parseAnalyticsQuery('tender:stripe date:2026-02-14 item:dumpling');
		expect(q2.tender).toBe('stripe');
		expect(q2.datePrefix).toBe('2026-02-14');
		expect(q2.itemQuery).toBe('dumpling');

		const q3 = parseAnalyticsQuery('table:4 speed<20 free text query');
		expect(q3.tableQuery).toBe('4');
		expect(q3.maxSpeedMinutes).toBe(20);
		expect(q3.textSearch).toBe('free text query');
	});

	it('filters historical day records accurately with string queries', () => {
		const sampleDays: BlackboxDayData[] = [
			{
				dayKey: '2026-02-14',
				date: new Date('2026-02-14T12:00:00Z'),
				totalOrders: 45,
				totalRevenue: 24500,
				completedOrders: 44,
				cancelledOrders: 1,
				byType: { dine_in: 30, preorder: 10, delivery: 5, retail: 0 },
				byTender: { stripe: 30, cash: 10, qerko: 5 },
				topItems: [{ name: 'Pork Dumplings', count: 60, revenue: 10800 }],
				staffOnDuty: ['Petr', 'Elena'],
				hasMenuSnapshot: true,
				galleryCount: 4,
				peakHour: 19,
				avgSpeedMinutes: 12,
			},
			{
				dayKey: '2026-02-15',
				date: new Date('2026-02-15T12:00:00Z'),
				totalOrders: 12,
				totalRevenue: 5200,
				completedOrders: 12,
				cancelledOrders: 0,
				byType: { dine_in: 2, preorder: 0, delivery: 0, retail: 10 },
				byTender: { stripe: 2, cash: 10, qerko: 0 },
				topItems: [{ name: 'Frozen Dumplings', count: 10, revenue: 3200 }],
				staffOnDuty: ['Petr'],
				hasMenuSnapshot: true,
				galleryCount: 1,
				peakHour: 14,
				avgSpeedMinutes: 5,
			},
		];

		// Query 1: revenue > 10000
		const r1 = filterByQuery(sampleDays, 'revenue>10000');
		expect(r1.length).toBe(1);
		expect(r1[0].dayKey).toBe('2026-02-14');

		// Query 2: type:retail
		const r2 = filterByQuery(sampleDays, 'type:retail');
		expect(r2.length).toBe(1);
		expect(r2[0].dayKey).toBe('2026-02-15');

		// Query 3: staff:Elena
		const r3 = filterByQuery(sampleDays, 'staff:Elena');
		expect(r3.length).toBe(1);
		expect(r3[0].dayKey).toBe('2026-02-14');

		// Query 4: text search 'dumplings'
		const r4 = filterByQuery(sampleDays, 'dumplings');
		expect(r4.length).toBe(2);
	});

	it('aggregates raw ledger and order rows into a rich BlackboxDayData summary', () => {
		const rawOrders = [
			{
				_id: 'o1',
				dayKey: '2026-02-14',
				orderType: 'dine_in' as const,
				status: 'completed' as const,
				total: 400,
				items: [{ name: 'Noodles', quantity: 2 }],
				source: 'qr' as const,
				createdAt: new Date('2026-02-14T18:00:00Z').getTime(),
			},
			{
				_id: 'o2',
				dayKey: '2026-02-14',
				orderType: 'preorder' as const,
				status: 'completed' as const,
				total: 600,
				items: [{ name: 'Dumplings', quantity: 3 }],
				source: 'online' as const,
				createdAt: new Date('2026-02-14T19:00:00Z').getTime(),
			},
		];

		const summary = buildDaySummary('2026-02-14', rawOrders, [], true, 2);
		expect(summary.totalOrders).toBe(2);
		expect(summary.totalRevenue).toBe(1000);
		expect(summary.byType.dine_in).toBe(1);
		expect(summary.byType.preorder).toBe(1);
		expect(summary.topItems.length).toBe(2);
		expect(summary.hasMenuSnapshot).toBe(true);
		expect(summary.galleryCount).toBe(2);
	});
});
