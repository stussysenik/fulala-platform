import { describe, it, expect } from 'vitest';
import { urgencyOf, URGENCY_RANK, promisedAt } from './urgency';

const NOW = 1_700_000_000_000;
const LEAD = 20; // minutes
const MIN = 60_000;

describe('urgencyOf', () => {
	it('is later outside the lead window', () => {
		expect(urgencyOf(NOW + 21 * MIN, NOW, LEAD)).toBe('later');
		expect(urgencyOf(NOW + 6 * 60 * MIN, NOW, LEAD)).toBe('later');
	});

	it('is soon exactly at the lead boundary', () => {
		expect(urgencyOf(NOW + 20 * MIN, NOW, LEAD)).toBe('soon');
	});

	it('is soon through the first half of the window', () => {
		expect(urgencyOf(NOW + 11 * MIN, NOW, LEAD)).toBe('soon');
	});

	it('is now at the half-window boundary and inside it', () => {
		expect(urgencyOf(NOW + 10 * MIN, NOW, LEAD)).toBe('now');
		expect(urgencyOf(NOW + 1 * MIN, NOW, LEAD)).toBe('now');
	});

	it('is now exactly at due, and overdue one millisecond later', () => {
		expect(urgencyOf(NOW, NOW, LEAD)).toBe('now');
		expect(urgencyOf(NOW - 1, NOW, LEAD)).toBe('overdue');
	});

	it('with a zero lead window, anything not yet due is later', () => {
		expect(urgencyOf(NOW + 1, NOW, 0)).toBe('later');
		expect(urgencyOf(NOW, NOW, 0)).toBe('now');
	});

	it('reads an as-soon-as-possible order against the kitchen window, not the clock tick', () => {
		// A walk-in typed one minute ago: due "now", not late.
		const createdAt = NOW - 1 * MIN;
		expect(urgencyOf(promisedAt(createdAt, createdAt, LEAD), NOW, LEAD)).toBe('soon');
		// The same walk-in an hour later is genuinely late.
		const old = NOW - 60 * MIN;
		expect(urgencyOf(promisedAt(old, old, LEAD), NOW, LEAD)).toBe('overdue');
	});

	it('leaves a timed promise alone', () => {
		const createdAt = NOW - 30 * MIN;
		expect(promisedAt(NOW + 90 * MIN, createdAt, LEAD)).toBe(NOW + 90 * MIN);
	});

	it('ranks overdue first and later last', () => {
		const lanes = (['later', 'now', 'soon', 'overdue'] as const)
			.slice()
			.sort((a, b) => URGENCY_RANK[a] - URGENCY_RANK[b]);
		expect(lanes).toEqual(['overdue', 'now', 'soon', 'later']);
	});
});
