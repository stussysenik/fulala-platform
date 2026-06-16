import { describe, expect, it } from 'vitest';
import { fromCzk } from '@fulala/domain';
import {
	mapOrderStatus,
	toCanonicalMenuItem,
	toCanonicalOrder,
	type LegacySiteOrder,
} from './legacySite.js';

describe('legacy site-app → canonical: menu items', () => {
	it('maps title→name and converts price to haléř', () => {
		const c = toCanonicalMenuItem(
			{ title: 'Spring Rolls', description: 'Crispy', price: 120, category: 'starters', isAvailable: true, sortOrder: 1 },
			'cat_x'
		);
		expect(c.name).toBe('Spring Rolls');
		expect(c.price).toBe(fromCzk(120));
		expect(c.description).toBe('Crispy');
	});
});

describe('legacy site-app → canonical: orders', () => {
	it('remaps only pending→submitted, others pass through', () => {
		expect(mapOrderStatus('pending')).toBe('submitted');
		expect(mapOrderStatus('preparing')).toBe('preparing');
		expect(mapOrderStatus('completed')).toBe('completed');
		expect(mapOrderStatus('cancelled')).toBe('cancelled');
	});

	it('records the rate the order actually charged (21%) and preserves money', () => {
		const legacy: LegacySiteOrder = {
			orderNumber: 'ORD-432749',
			status: 'pending',
			items: [{ menuItemId: 's1', title: 'Spring Rolls', price: 120, quantity: 1 }],
			subtotal: 120,
			tax: 25,
			total: 145,
			createdAt: 1_700_000_000_000,
			updatedAt: 1_700_000_000_000,
		};
		const { order, items } = toCanonicalOrder(legacy, {
			dayKey: '2026-06-16',
			dailySeq: 7,
			chargedVatRate: 0.21,
			resolveMenuItemId: (id) => `canon_${id}`,
		});
		expect(order.status).toBe('submitted');
		expect(order.vatRate).toBe(0.21); // faithful to what was charged
		expect(order.total).toBe(fromCzk(145));
		expect(order.settled).toBe(false);
		expect(items[0]?.nameSnapshot).toBe('Spring Rolls');
		expect(items[0]?.lineSubtotal).toBe(fromCzk(120));
	});
});
