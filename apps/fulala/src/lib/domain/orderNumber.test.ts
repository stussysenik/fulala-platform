import { describe, it, expect } from 'vitest';
import { formatOrderNumber, mmdd, type OrderNumberInput } from './orderNumber';

describe('mmdd', () => {
	it('extracts MMDD from a Prague day key', () => {
		expect(mmdd('2026-06-28')).toBe('0628');
		expect(mmdd('2026-12-01')).toBe('1201');
	});
	it('is empty for a missing or malformed key', () => {
		expect(mmdd(undefined)).toBe('');
		expect(mmdd('2026/06/28')).toBe('');
		expect(mmdd('')).toBe('');
	});
});

describe('formatOrderNumber — main channel', () => {
	const o: OrderNumberInput = { dailyNumber: 47, dayKey: '2026-06-28', source: 'qr' };

	it('short is the called-out "#47"', () => {
		expect(formatOrderNumber(o, 'short')).toBe('#47');
	});
	it('sourced prefixes the channel (Q/S/O)', () => {
		expect(formatOrderNumber(o, 'sourced')).toBe('Q47');
		expect(formatOrderNumber({ ...o, source: 'staff' }, 'sourced')).toBe('S47');
		expect(formatOrderNumber({ ...o, source: 'online' }, 'sourced')).toBe('O47');
	});
	it('dated zero-pads to 3 for sortable history', () => {
		expect(formatOrderNumber(o, 'dated')).toBe('0628-047');
		expect(formatOrderNumber({ ...o, dailyNumber: 5 }, 'dated')).toBe('0628-005');
	});
	it('full carries date + channel marker', () => {
		expect(formatOrderNumber(o, 'full')).toBe('0628·Q47');
		expect(formatOrderNumber(o)).toBe('0628·Q47'); // default style
	});
});

describe('formatOrderNumber — special channel sits outside the main run', () => {
	const sp: OrderNumberInput = { dailyNumber: 3, dayKey: '2026-06-28', source: 'staff', channel: 'special' };

	it('marks every style with SP, never a source letter', () => {
		expect(formatOrderNumber(sp, 'short')).toBe('SP3');
		expect(formatOrderNumber(sp, 'sourced')).toBe('SP3');
		expect(formatOrderNumber(sp, 'dated')).toBe('0628-SP3');
		expect(formatOrderNumber(sp, 'full')).toBe('0628·SP3');
	});
});

describe('formatOrderNumber — graceful degradation without a day key', () => {
	const draft: OrderNumberInput = { dailyNumber: 9, source: 'qr' };

	it('date styles fall back to the dateless sourced form', () => {
		expect(formatOrderNumber(draft, 'dated')).toBe('Q9');
		expect(formatOrderNumber(draft, 'full')).toBe('Q9');
	});
	it('defaults source to qr when unset', () => {
		expect(formatOrderNumber({ dailyNumber: 1 }, 'sourced')).toBe('Q1');
	});
});
