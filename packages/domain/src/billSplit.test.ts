import { describe, expect, it } from 'vitest';
import { fromCzk, cents } from './money.js';
import { splitBill } from './billSplit.js';

describe('splitBill', () => {
	it('splits evenly when divisible', () => {
		expect(splitBill(fromCzk(300), 3)).toEqual([fromCzk(100), fromCzk(100), fromCzk(100)]);
	});

	it('puts the remainder on the earliest shares, sum equals total', () => {
		const shares = splitBill(cents(10001), 3); // 10001 / 3
		expect(shares).toEqual([cents(3334), cents(3334), cents(3333)]);
		expect(shares.reduce((a, b) => a + b, 0)).toBe(10001);
	});

	it('returns the whole total for fewer than two people', () => {
		expect(splitBill(fromCzk(250), 1)).toEqual([fromCzk(250)]);
	});

	it('returns [] for negative totals', () => {
		expect(splitBill(cents(-100), 2)).toEqual([]);
	});
});
