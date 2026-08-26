import { describe, it, expect } from 'vitest';
import {
	shouldRotate,
	rotatesIn,
	isValidInterval,
	DEFAULT_ROTATION_INTERVAL_MS,
	MIN_ROTATION_INTERVAL_MS
} from './rotation';

/**
 * Pure rotation guard (qr-rotation spec): a table's code rotates on an interval.
 * Boundary is >=: a code exactly as old as the interval is due. No active code is
 * NOT a rotation — issuing the first code is provisioning, not rotating.
 */
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const T0 = 1_700_000_000_000;

describe('shouldRotate', () => {
	it('is false when age < interval', () => {
		expect(shouldRotate({ createdAt: T0 }, DAY, T0 + 23 * HOUR)).toBe(false);
	});

	it('is true when age > interval', () => {
		expect(shouldRotate({ createdAt: T0 }, DAY, T0 + DAY + 1)).toBe(true);
	});

	it('is true exactly at the boundary (age >= interval)', () => {
		expect(shouldRotate({ createdAt: T0 }, DAY, T0 + DAY)).toBe(true);
	});

	it('is false for a null active code — no code means issue, not rotate', () => {
		expect(shouldRotate(null, DAY, T0)).toBe(false);
		expect(shouldRotate(undefined, DAY, T0)).toBe(false);
	});
});

describe('rotatesIn', () => {
	it('returns 0 when overdue', () => {
		expect(rotatesIn({ createdAt: T0 }, DAY, T0 + 25 * HOUR)).toBe(0);
	});

	it('returns a positive duration when not due', () => {
		const ms = rotatesIn({ createdAt: T0 }, DAY, T0 + 10 * HOUR);
		expect(ms).toBe(14 * HOUR);
	});

	it('returns 0 exactly at the interval', () => {
		expect(rotatesIn({ createdAt: T0 }, DAY, T0 + DAY)).toBe(0);
	});
});

describe('interval validation (settings boundary)', () => {
	it('accepts the default of 24h and values above the floor', () => {
		expect(DEFAULT_ROTATION_INTERVAL_MS).toBe(DAY);
		expect(isValidInterval(MIN_ROTATION_INTERVAL_MS)).toBe(true);
		expect(isValidInterval(12 * HOUR)).toBe(true);
	});

	it('rejects values below the sane floor (1h)', () => {
		expect(MIN_ROTATION_INTERVAL_MS).toBe(HOUR);
		expect(isValidInterval(HOUR - 1)).toBe(false);
		expect(isValidInterval(0)).toBe(false);
		expect(isValidInterval(Number.NaN)).toBe(false);
	});
});
