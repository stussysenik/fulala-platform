import { describe, it, expect } from 'vitest';
import {
	checkAvailability,
	itemLabel,
	capacityErrorFrom,
	type CatalogueEntry,
} from './capacity';

const noodles: CatalogueEntry = {
	menuItemId: 'itm_noodles',
	name: 'Chicken noodles',
	nameLocal: 'Kuřecí nudle',
	nameChinese: '鸡肉面',
	isAvailable: true,
};
const dumplings: CatalogueEntry = {
	menuItemId: 'itm_dumplings',
	name: 'Pork dumplings',
	nameLocal: 'Vepřové knedlíčky',
	nameChinese: '猪肉饺子',
	isAvailable: false,
};
const tea: CatalogueEntry = {
	menuItemId: 'itm_tea',
	name: 'Jasmine tea',
	isAvailable: false,
};

function catalogue(...entries: CatalogueEntry[]) {
	return new Map(entries.map((e) => [e.menuItemId, e]));
}

describe('checkAvailability', () => {
	it('accepts an order whose every line is on', () => {
		const result = checkAvailability(
			[{ menuItemId: 'itm_noodles' }, { menuItemId: 'itm_noodles' }],
			catalogue(noodles)
		);
		expect(result.ok).toBe(true);
	});

	it('refuses an order containing an 86d item and names it', () => {
		const result = checkAvailability(
			[{ menuItemId: 'itm_noodles' }, { menuItemId: 'itm_dumplings' }],
			catalogue(noodles, dumplings)
		);
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.error.code).toBe('item_unavailable');
		expect(result.error.items).toHaveLength(1);
		expect(result.error.items[0].name).toBe('Pork dumplings');
	});

	it('names every unavailable item once, in the order the guest added them', () => {
		const result = checkAvailability(
			[
				{ menuItemId: 'itm_tea' },
				{ menuItemId: 'itm_dumplings' },
				{ menuItemId: 'itm_tea' },
			],
			catalogue(noodles, dumplings, tea)
		);
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.error.items.map((i) => i.menuItemId)).toEqual([
			'itm_tea',
			'itm_dumplings',
		]);
	});

	it('ignores a line whose item is not in the catalogue — pricing already refused it', () => {
		const result = checkAvailability([{ menuItemId: 'itm_ghost' }], catalogue(noodles));
		expect(result.ok).toBe(true);
	});

	it('accepts an empty order — emptiness is not a capacity question', () => {
		expect(checkAvailability([], catalogue(noodles)).ok).toBe(true);
	});
});

describe('itemLabel', () => {
	it('reads Czech first for a Czech guest, then the Chinese name', () => {
		expect(itemLabel(dumplings, 'cs')).toBe('Vepřové knedlíčky (猪肉饺子)');
	});

	it('reads English for an English guest, then the Chinese name', () => {
		expect(itemLabel(dumplings, 'en')).toBe('Pork dumplings (猪肉饺子)');
	});

	it('falls back to the English name when an item has no Czech one', () => {
		expect(itemLabel(tea, 'cs')).toBe('Jasmine tea');
	});
});

describe('capacityErrorFrom', () => {
	it('reads the refusal off a thrown ConvexError', () => {
		const thrown = {
			data: { code: 'item_unavailable', items: [{ menuItemId: 'itm_tea', name: 'Jasmine tea' }] },
		};
		expect(capacityErrorFrom(thrown)?.items[0].name).toBe('Jasmine tea');
	});

	it('returns null for any other failure, so the generic message still shows', () => {
		expect(capacityErrorFrom(new Error('network down'))).toBeNull();
		expect(capacityErrorFrom({ data: { code: 'something_else', items: [] } })).toBeNull();
		expect(capacityErrorFrom({ data: 'a plain string payload' })).toBeNull();
		expect(capacityErrorFrom(null)).toBeNull();
	});
});
