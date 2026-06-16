import { describe, expect, it } from 'vitest';
import { pragueDayKey, pragueDayStartUtc, pragueUtcOffsetHours } from './dayKey.js';

describe('pragueDayKey', () => {
	it('uses CET (+1) in winter and CEST (+2) in summer', () => {
		expect(pragueUtcOffsetHours(Date.UTC(2026, 0, 15))).toBe(1); // January
		expect(pragueUtcOffsetHours(Date.UTC(2026, 6, 15))).toBe(2); // July
	});

	it('rolls the day key at Prague local midnight, not UTC midnight', () => {
		// 2026-06-15 22:30 UTC is already 2026-06-16 00:30 in Prague (CEST +2).
		expect(pragueDayKey(Date.UTC(2026, 5, 15, 22, 30))).toBe('2026-06-16');
		// 2026-06-15 21:30 UTC is still 2026-06-15 23:30 in Prague.
		expect(pragueDayKey(Date.UTC(2026, 5, 15, 21, 30))).toBe('2026-06-15');
	});

	it('round-trips a day key to its UTC start and back', () => {
		const startUtc = pragueDayStartUtc('2026-06-16');
		expect(pragueDayKey(startUtc)).toBe('2026-06-16');
	});
});
