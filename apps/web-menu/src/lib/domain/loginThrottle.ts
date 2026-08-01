/**
 * Login throttle — the pure core.
 *
 * Password guessing is only cheap if every attempt costs the same. After
 * `FREE_ATTEMPTS` consecutive failures for one email, each further failure locks
 * that email for a window that doubles, capped at `MAX_LOCKOUT_MS`. A success
 * clears the record entirely.
 */

/** Failures allowed before the first lockout. */
export const FREE_ATTEMPTS = 5;

/** Lockout after the first failure past `FREE_ATTEMPTS`. */
export const BASE_LOCKOUT_MS = 30_000;

/** Ceiling on the doubling — 15 minutes is long enough to make guessing useless. */
export const MAX_LOCKOUT_MS = 15 * 60_000;

/** Consecutive failures are forgotten after this long with no attempt. */
export const ATTEMPT_TTL_MS = 60 * 60_000;

export type ThrottleRecord = {
	/** Consecutive failures since the last success or expiry. */
	failures: number;
	/** Epoch ms; attempts before this are refused outright. */
	lockedUntil: number;
	/** Epoch ms of the most recent failure. */
	lastFailureAt: number;
};

/** A record whose failure streak has aged out counts as no record at all. */
function isStale(record: ThrottleRecord, now: number): boolean {
	return now - record.lastFailureAt >= ATTEMPT_TTL_MS && now >= record.lockedUntil;
}

/** Milliseconds the caller must wait, or 0 when the attempt may proceed. */
export function lockoutRemaining(record: ThrottleRecord | null, now: number): number {
	if (!record || isStale(record, now)) return 0;
	return Math.max(0, record.lockedUntil - now);
}

export function isLocked(record: ThrottleRecord | null, now: number): boolean {
	return lockoutRemaining(record, now) > 0;
}

/** The window applied on the nth consecutive failure (1-indexed). */
export function lockoutForFailures(failures: number): number {
	if (failures <= FREE_ATTEMPTS) return 0;
	const doublings = failures - FREE_ATTEMPTS - 1;
	return Math.min(BASE_LOCKOUT_MS * 2 ** doublings, MAX_LOCKOUT_MS);
}

/** Fold a failed attempt into the record. */
export function recordFailure(record: ThrottleRecord | null, now: number): ThrottleRecord {
	const previous = record && !isStale(record, now) ? record.failures : 0;
	const failures = previous + 1;
	return {
		failures,
		lockedUntil: now + lockoutForFailures(failures),
		lastFailureAt: now
	};
}
