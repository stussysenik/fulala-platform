import { describe, it, expect } from 'vitest';
import {
	SKIPPED_STATES,
	nextStatus,
	canTransitionForType,
	assertTransitionForType,
} from './orderStateMachine';
import { ORDER_TYPES } from './orderType';

describe('SKIPPED_STATES', () => {
	it('retail is the only type that skips the kitchen', () => {
		expect(SKIPPED_STATES.retail).toEqual(['preparing']);
		for (const type of ORDER_TYPES.filter((t) => t !== 'retail')) {
			expect(SKIPPED_STATES[type]).toEqual([]);
		}
	});
});

describe('retail — picked off a shelf, never cooked', () => {
	it('goes straight from submitted to ready', () => {
		expect(nextStatus('retail', 'submitted')).toBe('ready');
	});

	it('refuses to enter preparing', () => {
		expect(canTransitionForType('retail', 'submitted', 'preparing')).toBe(false);
		expect(() => assertTransitionForType('retail', 'submitted', 'preparing')).toThrow(
			/never enter "preparing"/
		);
	});

	it('still walks the rest of the one lifecycle', () => {
		expect(nextStatus('retail', 'active')).toBe('submitted');
		expect(nextStatus('retail', 'ready')).toBe('served');
		expect(nextStatus('retail', 'served')).toBe('completed');
		expect(nextStatus('retail', 'completed')).toBeNull();
	});

	it('can still be cancelled before it is handed over', () => {
		expect(canTransitionForType('retail', 'submitted', 'cancelled')).toBe(true);
	});
});

describe('dine_in — unchanged from today', () => {
	it('walks every kitchen stage', () => {
		expect(nextStatus('dine_in', 'submitted')).toBe('preparing');
		expect(nextStatus('dine_in', 'preparing')).toBe('ready');
		expect(nextStatus('dine_in', 'ready')).toBe('served');
	});

	it('rejects a jump past the kitchen', () => {
		expect(canTransitionForType('dine_in', 'submitted', 'ready')).toBe(false);
		expect(() => assertTransitionForType('dine_in', 'submitted', 'ready')).toThrow(
			/submitted → ready for dine_in/
		);
	});
});

describe('preorder and delivery share the dine_in lifecycle', () => {
	for (const type of ['preorder', 'delivery'] as const) {
		it(`${type} walks preparing → ready → served`, () => {
			expect(nextStatus(type, 'submitted')).toBe('preparing');
			expect(nextStatus(type, 'preparing')).toBe('ready');
			expect(nextStatus(type, 'ready')).toBe('served');
		});
	}
});

describe('no type invents a state', () => {
	it('every skipped state is a real lifecycle state', () => {
		const real = ['active', 'submitted', 'preparing', 'ready', 'served', 'completed', 'cancelled'];
		for (const type of ORDER_TYPES) {
			for (const skipped of SKIPPED_STATES[type]) {
				expect(real).toContain(skipped);
			}
		}
	});

	it('terminal states are terminal for every type', () => {
		for (const type of ORDER_TYPES) {
			expect(nextStatus(type, 'completed')).toBeNull();
			expect(nextStatus(type, 'cancelled')).toBeNull();
		}
	});
});
