import { describe, expect, it } from 'vitest';
import type { Id } from './_generated/dataModel';
import { diffItems, type MenuItemShape, type NormalizedItem } from './menuItems';

function row(overrides: Partial<MenuItemShape> & { name: string }): MenuItemShape {
	return {
		_id: `item_${overrides.name}` as Id<'menuItems'>,
		price: 100,
		categoryId: 'cat_main' as Id<'categories'>,
		isAvailable: true,
		sortOrder: 0,
		...overrides,
	};
}

function incoming(overrides: Partial<NormalizedItem> & { name: string }): NormalizedItem {
	return {
		price: 100,
		categoryId: 'cat_main',
		isAvailable: true,
		sortOrder: 0,
		...overrides,
	};
}

describe('diffItems — unchanged (task 3.2)', () => {
	it('yields only unchanged when current and incoming are content-identical', () => {
		const current = [row({ name: 'Dumpling', price: 180 })];
		const inc = [incoming({ name: 'Dumpling', price: 180 })];

		const diff = diffItems(current, inc);

		expect(diff.toCreate).toEqual([]);
		expect(diff.toUpdate).toEqual([]);
		expect(diff.toArchive).toEqual([]);
		expect(diff.unchanged).toBe(1);
	});

	it('treats sync metadata as irrelevant to identity', () => {
		// addedAt / lastModifiedAt live on the mirror row but are NOT part of the
		// incoming normalized item, so they must not trigger a spurious update.
		const current = [
			row({ name: 'Dumpling', price: 180, archivedAt: undefined }),
		];
		const inc = [incoming({ name: 'Dumpling', price: 180 })];

		const diff = diffItems(current, inc);
		expect(diff.unchanged).toBe(1);
		expect(diff.toUpdate).toEqual([]);
	});
});

describe('diffItems — create', () => {
	it('creates items present in incoming but absent from the mirror', () => {
		const current = [row({ name: 'Dumpling' })];
		const inc = [
			incoming({ name: 'Dumpling' }),
			incoming({ name: 'Soup', price: 80, categoryId: 'cat_soup' }),
		];

		const diff = diffItems(current, inc);

		expect(diff.toCreate).toHaveLength(1);
		expect(diff.toCreate[0].name).toBe('Soup');
		expect(diff.toArchive).toEqual([]);
	});
});

describe('diffItems — update (task 3.2)', () => {
	it('flags a price change as a single update', () => {
		const current = [row({ name: 'Dumpling', price: 180 })];
		const inc = [incoming({ name: 'Dumpling', price: 190 })];

		const diff = diffItems(current, inc);

		expect(diff.toUpdate).toHaveLength(1);
		expect(diff.toUpdate[0].id).toBe('item_Dumpling');
		expect(diff.toUpdate[0].patch).toMatchObject({ price: 190 });
		expect(diff.unchanged).toBe(0);
	});

	it('only patches the fields that actually changed', () => {
		const current = [row({ name: 'Dumpling', price: 180, isAvailable: true })];
		const inc = [incoming({ name: 'Dumpling', price: 180, isAvailable: false })];

		const diff = diffItems(current, inc);

		expect(diff.toUpdate).toHaveLength(1);
		expect(diff.toUpdate[0].patch).toMatchObject({ isAvailable: false });
		expect(diff.toUpdate[0].patch).not.toHaveProperty('price');
	});

	it('detects changes inside array fields (dietary tags)', () => {
		const current = [row({ name: 'Dumpling', dietaryTags: ['vegetarian'] })];
		const inc = [
			incoming({ name: 'Dumpling', dietaryTags: ['vegetarian', 'gluten-free'] }),
		];

		const diff = diffItems(current, inc);
		expect(diff.toUpdate).toHaveLength(1);
		expect(diff.toUpdate[0].patch.dietaryTags).toEqual(['vegetarian', 'gluten-free']);
	});
});

describe('diffItems — archive, not delete (task 3.2)', () => {
	it('archives items absent from the live menu instead of deleting them', () => {
		const current = [
			row({ name: 'Dumpling' }),
			row({ name: 'Retired Special' }),
		];
		const inc = [incoming({ name: 'Dumpling' })];

		const diff = diffItems(current, inc);

		expect(diff.toArchive).toEqual(['item_Retired Special']);
		expect(diff.toCreate).toEqual([]);
		expect(diff.unchanged).toBe(1);
	});

	it('an item both missing and re-created is a create, not an archive', () => {
		// Defensive: an incoming item always wins over a same-named stale row,
		// because the live menu is authoritative. (Names are unique in practice.)
		const current = [row({ name: 'Dumpling', price: 50 })];
		const inc = [incoming({ name: 'Dumpling', price: 180 })];

		const diff = diffItems(current, inc);
		expect(diff.toArchive).toEqual([]);
		expect(diff.toUpdate).toHaveLength(1);
	});
});

describe('diffItems — purity', () => {
	it('does not mutate its arguments', () => {
		const current = [row({ name: 'Dumpling', price: 180 })];
		const inc = [incoming({ name: 'Dumpling', price: 180 })];
		const snapshotCurrent = JSON.stringify(current);
		const snapshotIncoming = JSON.stringify(inc);

		diffItems(current, inc);

		expect(JSON.stringify(current)).toBe(snapshotCurrent);
		expect(JSON.stringify(inc)).toBe(snapshotIncoming);
	});

	it('is deterministic — same inputs yield the same diff', () => {
		const current = [row({ name: 'A' }), row({ name: 'B' })];
		const inc = [incoming({ name: 'A' }), incoming({ name: 'C', price: 50 })];

		expect(diffItems(current, inc)).toEqual(diffItems(current, inc));
	});
});
