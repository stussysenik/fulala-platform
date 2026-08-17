import { describe, expect, it } from 'vitest';
import {
	normalizeLiveMenu,
	parsePrice,
	MenuNormalizationError,
	DIETARY_TAGS,
	type LiveMenuItem,
} from './normalize';

// Baseline well-formed item — every test mutates from this.
const wellFormed: LiveMenuItem = {
	name: 'Kuriakové knedlíky',
	nameLocal: 'Kuriakové knedlíky',
	price: 180,
	categoryId: 'cat_main',
	isAvailable: true,
	description: 'Rice-flour dumplings',
	dietaryTags: ['vegetarian', 'gluten-free'],
	allergenCodes: ['A1', 'A3'],
	allergens: [1, 3],
	imageUrl: 'https://menu.fulala.cz/img/dumpling.jpg',
};

describe('normalizeLiveMenu — happy path', () => {
	it('maps a well-formed item onto the schema shape', () => {
		const [item] = normalizeLiveMenu([wellFormed]);
		expect(item).toMatchObject({
			name: 'Kuriakové knedlíky',
			nameLocal: 'Kuriakové knedlíky',
			price: 180,
			categoryId: 'cat_main',
			isAvailable: true,
			description: 'Rice-flour dumplings',
			dietaryTags: ['vegetarian', 'gluten-free'],
			allergenCodes: ['A1', 'A3'],
			allergens: [1, 3],
			imageUrl: 'https://menu.fulala.cz/img/dumpling.jpg',
		});
		expect(item.sortOrder).toBe(0);
	});

	it('trims surrounding whitespace on string fields', () => {
		const [item] = normalizeLiveMenu([
			{ ...wellFormed, name: '  Dumpling  ', description: '  tasty  ' },
		]);
		expect(item.name).toBe('Dumpling');
		expect(item.description).toBe('tasty');
	});

	it('falls back to array index when sortOrder is absent', () => {
		const [, second] = normalizeLiveMenu([
			{ ...wellFormed, sortOrder: 5 },
			{ ...wellFormed, name: 'Second' },
		]);
		expect(second.sortOrder).toBe(1);
	});

	it('omits optional fields that are null rather than passing null through', () => {
		const [item] = normalizeLiveMenu([
			{ ...wellFormed, description: null, imageUrl: null },
		]);
		expect(item).not.toHaveProperty('description');
		expect(item).not.toHaveProperty('imageUrl');
	});

	it('accepts an item with only the required fields', () => {
		const [item] = normalizeLiveMenu([
			{ name: 'Coke', price: 45, categoryId: 'cat_drink', isAvailable: true },
		]);
		expect(item).toMatchObject({
			name: 'Coke',
			price: 45,
			categoryId: 'cat_drink',
			isAvailable: true,
		});
		expect(item.dietaryTags).toBeUndefined();
		expect(item.allergens).toBeUndefined();
	});

	it('returns an empty array for an empty payload', () => {
		expect(normalizeLiveMenu([])).toEqual([]);
	});
});

describe('normalizeLiveMenu — required-field validation (partial-mirror guard)', () => {
	const required = ['name', 'price', 'categoryId', 'isAvailable'] as const;

	for (const field of required) {
		it(`throws MenuNormalizationError on item[0].${field} when missing`, () => {
			const { [field]: _omit, ...rest } = wellFormed;
			expect(() => normalizeLiveMenu([rest])).toThrow(MenuNormalizationError);
		});
	}

	it('reports the offending field and index on the error', () => {
		try {
			normalizeLiveMenu([{ ...wellFormed, name: '' }]);
			expect.unreachable('expected a normalization error');
		} catch (err) {
			expect(err).toBeInstanceOf(MenuNormalizationError);
			expect((err as MenuNormalizationError).field).toBe('name');
			expect((err as MenuNormalizationError).index).toBe(0);
		}
	});

	it('points at the correct index when a later item is invalid', () => {
		try {
			normalizeLiveMenu([
				wellFormed,
				{ ...wellFormed, name: 'OK', price: 'free' },
			]);
			expect.unreachable('expected a normalization error');
		} catch (err) {
			expect((err as MenuNormalizationError).index).toBe(1);
			expect((err as MenuNormalizationError).field).toBe('price');
		}
	});

	it('rejects a non-array payload', () => {
		expect(() => normalizeLiveMenu(undefined as unknown as LiveMenuItem[])).toThrow(
			MenuNormalizationError,
		);
	});
});

describe('parsePrice — integer crowns', () => {
	it('passes through a whole number', () => {
		expect(parsePrice(180, 0)).toBe(180);
	});

	it('parses a numeric string', () => {
		expect(parsePrice('89', 0)).toBe(89);
	});

	it('rounds a decimal to the nearest crown', () => {
		expect(parsePrice(180.4, 0)).toBe(180);
		expect(parsePrice(180.5, 0)).toBe(181);
		expect(parsePrice(180.6, 0)).toBe(181);
	});

	it('strips a currency suffix from a string', () => {
		expect(parsePrice('180 Kč', 0)).toBe(180);
		expect(parsePrice('1,290', 0)).toBe(1290);
	});

	it('throws on a non-numeric string', () => {
		expect(() => parsePrice('free', 0)).toThrow(MenuNormalizationError);
	});

	it('throws on a negative number', () => {
		expect(() => parsePrice(-5, 0)).toThrow(MenuNormalizationError);
	});

	it('throws on NaN / Infinity', () => {
		expect(() => parsePrice(Number.NaN, 0)).toThrow(MenuNormalizationError);
		expect(() => parsePrice(Number.POSITIVE_INFINITY, 0)).toThrow(MenuNormalizationError);
	});

	it('throws on a non-number/non-string value', () => {
		expect(() => parsePrice({}, 0)).toThrow(MenuNormalizationError);
	});
});

describe('dietary tags — normalize to canonical enum', () => {
	it('keeps canonical tags as-is', () => {
		const [item] = normalizeLiveMenu([
			{ ...wellFormed, dietaryTags: ['vegan', 'contains-pork'] },
		]);
		expect(item.dietaryTags).toEqual(['vegan', 'contains-pork']);
	});

	it('lowercases and trags mixed-case input', () => {
		const [item] = normalizeLiveMenu([
			{ ...wellFormed, dietaryTags: ['Vegetarian', '  Gluten-Free '] },
		]);
		expect(item.dietaryTags).toEqual(['vegetarian', 'gluten-free']);
	});

	it('exposes the full canonical tag list for the schema union', () => {
		expect(DIETARY_TAGS).toEqual([
			'vegetarian',
			'vegan',
			'contains-seafood',
			'contains-pork',
			'contains-beef',
			'contains-chicken',
			'contains-nuts',
			'gluten-free',
			'dairy-free',
			'halal',
			'kosher',
		]);
	});

	it('rejects an unknown tag — prevents a bad tag entering the mirror', () => {
		expect(() =>
			normalizeLiveMenu([{ ...wellFormed, dietaryTags: ['keto'] }]),
		).toThrow(MenuNormalizationError);
	});

	it('rejects a non-string tag', () => {
		expect(() =>
			normalizeLiveMenu([{ ...wellFormed, dietaryTags: [42] }]),
		).toThrow(MenuNormalizationError);
	});

	it('rejects a non-array dietaryTags value', () => {
		expect(() =>
			normalizeLiveMenu([{ ...wellFormed, dietaryTags: 'vegan' }]),
		).toThrow(MenuNormalizationError);
	});
});

describe('purity — bijection over valid input, no mutation', () => {
	it('produces a new array and new objects, not the same references', () => {
		const input = [{ ...wellFormed }];
		const output = normalizeLiveMenu(input);
		expect(output).not.toBe(input);
		expect(output[0]).not.toBe(input[0]);
	});

	it('does not mutate the input items', () => {
		const input = [{ ...wellFormed, name: '  Spicy  ' }];
		const snapshot = JSON.stringify(input);
		normalizeLiveMenu(input);
		expect(JSON.stringify(input)).toBe(snapshot);
	});

	it('is deterministic — same input yields identical output', () => {
		const input = [wellFormed, { ...wellFormed, name: 'Second', price: 95 }];
		expect(normalizeLiveMenu(input)).toEqual(normalizeLiveMenu(input));
	});
});
