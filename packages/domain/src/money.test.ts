import { describe, expect, it } from 'vitest';
import { addCents, cents, fromCzk, mulCents, toCzk, ZERO } from './money.js';

describe('money (Cents)', () => {
	it('rejects non-integer haléř', () => {
		expect(() => cents(1.5)).toThrow();
		expect(() => cents(Number.NaN)).toThrow();
	});

	it('converts crowns to haléř and back', () => {
		expect(fromCzk(149)).toBe(14900);
		expect(toCzk(fromCzk(149))).toBe(149);
	});

	it('toCzk rounds to the nearest crown', () => {
		expect(toCzk(cents(14949))).toBe(149);
		expect(toCzk(cents(14950))).toBe(150);
	});

	it('adds and multiplies exactly', () => {
		expect(addCents(fromCzk(100), fromCzk(49))).toBe(14900);
		expect(mulCents(fromCzk(50), 3)).toBe(15000);
		expect(addCents()).toBe(ZERO);
	});

	it('rejects non-integer quantities', () => {
		expect(() => mulCents(fromCzk(50), 1.5)).toThrow();
	});
});
