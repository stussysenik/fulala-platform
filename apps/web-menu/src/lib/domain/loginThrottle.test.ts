import { describe, it, expect } from 'vitest';
import {
	ATTEMPT_TTL_MS,
	BASE_LOCKOUT_MS,
	FREE_ATTEMPTS,
	MAX_LOCKOUT_MS,
	isLocked,
	lockoutForFailures,
	lockoutRemaining,
	recordFailure,
	type ThrottleRecord
} from './loginThrottle';

const T0 = 1_700_000_000_000;

/** Fail `n` times back to back, one millisecond apart. */
function failStreak(n: number, start = T0): ThrottleRecord {
	let record: ThrottleRecord | null = null;
	for (let i = 0; i < n; i++) record = recordFailure(record, start + i);
	return record as ThrottleRecord;
}

describe('lockoutForFailures', () => {
	it('lets the first five failures through free', () => {
		for (let n = 1; n <= FREE_ATTEMPTS; n++) expect(lockoutForFailures(n)).toBe(0);
	});

	it('doubles the window on each failure past the free ones', () => {
		expect(lockoutForFailures(FREE_ATTEMPTS + 1)).toBe(BASE_LOCKOUT_MS);
		expect(lockoutForFailures(FREE_ATTEMPTS + 2)).toBe(BASE_LOCKOUT_MS * 2);
		expect(lockoutForFailures(FREE_ATTEMPTS + 3)).toBe(BASE_LOCKOUT_MS * 4);
	});

	it('caps the window at fifteen minutes', () => {
		expect(lockoutForFailures(FREE_ATTEMPTS + 20)).toBe(MAX_LOCKOUT_MS);
	});
});

describe('recordFailure', () => {
	it('counts a first failure without locking anyone out', () => {
		const record = recordFailure(null, T0);
		expect(record.failures).toBe(1);
		expect(isLocked(record, T0)).toBe(false);
	});

	it('locks the sixth consecutive failure for thirty seconds', () => {
		const record = failStreak(FREE_ATTEMPTS + 1);
		expect(isLocked(record, T0)).toBe(true);
		expect(lockoutRemaining(record, T0)).toBeGreaterThan(BASE_LOCKOUT_MS - 100);
	});

	it('releases the lock once the window passes', () => {
		const record = failStreak(FREE_ATTEMPTS + 1);
		expect(isLocked(record, record.lockedUntil)).toBe(false);
	});

	it('keeps escalating when guessing resumes after a lock expires', () => {
		const locked = failStreak(FREE_ATTEMPTS + 1);
		const next = recordFailure(locked, locked.lockedUntil);
		expect(next.failures).toBe(FREE_ATTEMPTS + 2);
		expect(next.lockedUntil - locked.lockedUntil).toBe(BASE_LOCKOUT_MS * 2);
	});

	it('forgets the streak after an hour of quiet', () => {
		const locked = failStreak(FREE_ATTEMPTS + 1);
		const later = locked.lastFailureAt + ATTEMPT_TTL_MS;
		expect(isLocked(locked, later)).toBe(false);
		expect(recordFailure(locked, later).failures).toBe(1);
	});
});

describe('lockoutRemaining', () => {
	it('is zero with no record at all', () => {
		expect(lockoutRemaining(null, T0)).toBe(0);
		expect(isLocked(null, T0)).toBe(false);
	});
});
