import { describe, expect, it } from 'vitest';
import { fromCzk } from '@fulala/domain';
import {
	mapCustomerOrderStatus,
	toCanonicalMenuItem,
	toCanonicalOrder,
	type LegacyCustomerOrder,
	type LegacyMenuItem,
} from './legacyMenu.js';

describe('legacy menu-app → canonical: menu items', () => {
	it('converts whole CZK prices to haléř', () => {
		const legacy: LegacyMenuItem = {
			name: 'Pork Bao',
			price: 89,
			isAvailable: true,
			sortOrder: 1,
			priceTiers: [{ quantity: '6ks', price: 169 }],
		};
		const c = toCanonicalMenuItem(legacy, 'cat_1');
		expect(c.price).toBe(fromCzk(89)); // 8900
		expect(c.priceTiers?.[0]?.price).toBe(fromCzk(169));
		expect(c.categoryId).toBe('cat_1');
	});

	it('converts legacy modifiers + drinkOptions into optionGroups', () => {
		const legacy: LegacyMenuItem = {
			name: 'Ramen',
			price: 150,
			isAvailable: true,
			sortOrder: 2,
			modifiers: { spiceLevel: ['mild', 'hot'], noodleType: ['thin', 'thick'] },
			drinkOptions: { temperatures: ['hot', 'iced'] },
		};
		const c = toCanonicalMenuItem(legacy, 'cat_2');
		const keys = c.optionGroups?.map((g) => g.key) ?? [];
		expect(keys).toContain('spiceLevel');
		expect(keys).toContain('noodleType');
		expect(keys).toContain('temperature');
	});

	it('omits absent optional fields (exactOptionalPropertyTypes-safe)', () => {
		const c = toCanonicalMenuItem(
			{ name: 'Tea', price: 45, isAvailable: true, sortOrder: 3 },
			'cat_3'
		);
		expect('nameLocal' in c).toBe(false);
		expect('optionGroups' in c).toBe(false);
	});
});

describe('legacy menu-app → canonical: orders', () => {
	it('maps cart status to the canonical lifecycle', () => {
		expect(mapCustomerOrderStatus('active')).toBe('draft');
		expect(mapCustomerOrderStatus('submitted')).toBe('submitted');
		expect(mapCustomerOrderStatus('completed')).toBe('completed');
	});

	it('preserves historical money (unit-converted) and snapshots line items', () => {
		const legacy: LegacyCustomerOrder = {
			status: 'completed',
			items: [{ menuItemId: 'm1', name: 'Pork Bao', quantity: 2, unitPrice: 89 }],
			subtotal: 178,
			tax: 19,
			total: 178,
			createdAt: 1_700_000_000_000,
		};
		const { order, items } = toCanonicalOrder(legacy, {
			dayKey: '2026-06-16',
			dailySeq: 1,
			orderNumber: 'ORD-1',
			vatRate: 0.12,
			resolveMenuItemId: (id) => `canon_${id}`,
		});
		expect(order.subtotal).toBe(fromCzk(178));
		expect(order.settled).toBe(true);
		expect(order.status).toBe('completed');
		expect(items[0]?.menuItemId).toBe('canon_m1');
		expect(items[0]?.lineSubtotal).toBe(fromCzk(178)); // 89*2
		expect(items[0]?.effectiveVatRate).toBe(0.12);
	});
});
