import { describe, expect, it } from 'vitest';
import {
	isAvailableFromMirror,
	isSellable,
	partitionByAvailability,
	type MenuItemLike,
	type AvailabilityOverrideLike,
} from './menuItem';

function item(overrides: Partial<MenuItemLike> & { _id?: unknown } = {}): MenuItemLike {
	return { isAvailable: true, ...overrides };
}

function overrideRow(overrides: Partial<AvailabilityOverrideLike> = {}): AvailabilityOverrideLike {
	return { available: false, reason: 'došlo těsto', ...overrides };
}

describe('isAvailableFromMirror', () => {
	it('is true when available and not archived', () => {
		expect(isAvailableFromMirror(item())).toBe(true);
	});

	it('is false when isAvailable is false', () => {
		expect(isAvailableFromMirror(item({ isAvailable: false }))).toBe(false);
	});

	it('is false when archivedAt is set (even if isAvailable is true)', () => {
		expect(isAvailableFromMirror(item({ archivedAt: 1700000000000 }))).toBe(false);
	});

	it('is false when isAvailable is undefined (defensive)', () => {
		expect(isAvailableFromMirror({})).toBe(false);
	});
});

describe('isSellable', () => {
	it('is true for a clean available item with no overrides', () => {
		expect(isSellable(item(), [])).toBe(true);
	});

	it('is false when the mirror says unavailable, even with no override', () => {
		expect(isSellable(item({ isAvailable: false }), [])).toBe(false);
	});

	it('an active override forcing unavailable makes an available item unsellable', () => {
		expect(isSellable(item(), [overrideRow({ available: false })])).toBe(false);
	});

	it('an override cannot re-enable a mirror-unavailable item (spec: OR of unavailability)', () => {
		// The spec says "unavailable if either the mirror says so OR an override
		// says so" — an override can only add unavailability, never override the
		// mirror to re-enable. Staff clear the override and wait for the next sync.
		expect(
			isSellable(item({ isAvailable: false }), [overrideRow({ available: true })])
		).toBe(false);
	});

	it('an already-cleared override is ignored', () => {
		expect(
			isSellable(item(), [
				overrideRow({ available: false, clearedAt: 1700000000000 }),
			])
		).toBe(true);
	});

	it('any one unavailable override wins over multiple available ones', () => {
		expect(
			isSellable(item(), [
				overrideRow({ available: true }),
				overrideRow({ available: false }),
				overrideRow({ available: true }),
			])
		).toBe(false);
	});

	it('a cleared unavailable override does not block', () => {
		expect(
			isSellable(item(), [
				overrideRow({ available: false, clearedAt: 1700000000000 }),
				overrideRow({ available: false }),
			])
		).toBe(false);
	});
});

describe('partitionByAvailability', () => {
	const a = { _id: 'a', name: 'A', isAvailable: true };
	const b = { _id: 'b', name: 'B', isAvailable: false };
	const c = { _id: 'c', name: 'C', isAvailable: true };

	it('splits items by mirror state when no overrides exist', () => {
		const { sellable, unsellable } = partitionByAvailability(
			[a, b, c],
			new Map()
		);
		expect(sellable.map((i) => i._id)).toEqual(['a', 'c']);
		expect(unsellable.map((i) => i._id)).toEqual(['b']);
	});

	it('applies overrides per item id', () => {
		const idx = new Map([
			['a', [overrideRow({ available: false })]], // override forces A unavailable
			// B is mirror-unavailable; an available:true override does NOT re-enable.
			['b', [overrideRow({ available: true })]],
		]);
		const { sellable, unsellable } = partitionByAvailability([a, b, c], idx);
		expect(sellable.map((i) => i._id)).toEqual(['c']);
		expect(unsellable.map((i) => i._id)).toEqual(['a', 'b']);
	});

	it('does not mutate the input list', () => {
		const input = [a, c];
		partitionByAvailability(input, new Map());
		expect(input).toHaveLength(2);
	});
});
