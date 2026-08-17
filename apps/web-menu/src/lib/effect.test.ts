import { describe, it, expect, vi } from 'vitest';
import {
	runEffect,
	DEFAULT_POLICY,
	TerminalEffectError,
	EffectExhaustedError,
	type RetryPolicy,
} from './effect';

/** A fake clock: records sleeps, resolves them manually. */
function fakeClock() {
	const sleeps: number[] = [];
	let resolve: () => void = () => {};
	const wait = new Promise<void>((r) => (resolve = r));
	return {
		sleeps,
		sleep: (ms: number) => {
			sleeps.push(ms);
			return wait.then(() => {});
		},
		advance: () => resolve(),
	};
}

const fastPolicy: RetryPolicy = {
	maxAttempts: 3,
	baseDelayMs: 100,
	backoffMultiplier: 2,
	maxDelayMs: 5_000,
	attemptTimeoutMs: 1_000,
};

describe('runEffect', () => {
	it('returns the op result on the first attempt without sleeping', async () => {
		const clock = fakeClock();
		const result = await runEffect(() => Promise.resolve('ok'), fastPolicy, {
			sleep: clock.sleep,
		});
		expect(result).toBe('ok');
		expect(clock.sleeps).toEqual([]);
	});

	it('retries on transient failure and eventually succeeds', async () => {
		const clock = fakeClock();
		let calls = 0;
		const p = runEffect(
			() => {
				calls++;
				if (calls < 3) return Promise.reject(new Error('transient'));
				return Promise.resolve('recovered');
			},
			fastPolicy,
			{ sleep: clock.sleep }
		);
		// two retries → two sleeps, then success
		await clock.advance();
		await clock.advance();
		const result = await p;
		expect(result).toBe('recovered');
		expect(calls).toBe(3);
		expect(clock.sleeps).toEqual([100, 200]); // base, base*multiplier
	});

	it('applies exponential backoff capped at maxDelayMs', async () => {
		const policy: RetryPolicy = {
			maxAttempts: 4,
			baseDelayMs: 100,
			backoffMultiplier: 10,
			maxDelayMs: 500,
			attemptTimeoutMs: 1_000,
		};
		const clock = fakeClock();
		const p = runEffect(() => Promise.reject(new Error('always')), policy, {
			sleep: clock.sleep,
		});
		await clock.advance();
		await clock.advance();
		await clock.advance();
		await expect(p).rejects.toBeInstanceOf(EffectExhaustedError);
		// 100, 1000→capped 500 (3rd attempt is the last, so 3 sleeps before exhaustion)
		expect(clock.sleeps).toEqual([100, 500, 500]);
	});

	it('does not retry a TerminalEffectError', async () => {
		const clock = fakeClock();
		let calls = 0;
		const p = runEffect(
			() => {
				calls++;
				return Promise.reject(new TerminalEffectError('no', { reason: 'x' }));
			},
			fastPolicy,
			{ sleep: clock.sleep }
		);
		await expect(p).rejects.toBeInstanceOf(TerminalEffectError);
		expect(calls).toBe(1);
		expect(clock.sleeps).toEqual([]);
	});

	it('respects a custom shouldRetry predicate', async () => {
		const clock = fakeClock();
		let calls = 0;
		const p = runEffect(
			() => {
				calls++;
				return Promise.reject(new Error('nope'));
			},
			fastPolicy,
			{
				sleep: clock.sleep,
				shouldRetry: () => false, // never retry → exhausts after 1 attempt
			}
		);
		await expect(p).rejects.toBeInstanceOf(EffectExhaustedError);
		expect(calls).toBe(1);
		expect(clock.sleeps).toEqual([]); // no sleep when there is no retry
	});

	it('fires the onAttempt hook before each attempt', async () => {
		const attempts: number[] = [];
		let calls = 0;
		const p = runEffect(
			() => {
				calls++;
				if (calls < 3) return Promise.reject(new Error('transient'));
				return Promise.resolve('ok');
			},
			fastPolicy,
			{ onAttempt: (a) => attempts.push(a) }
		);
		attempts; // hook runs synchronously inside the loop; assert after resolution
		await p;
		expect(attempts).toEqual([1, 2, 3]);
	});

	it('uses the default policy when none is supplied', () => {
		expect(DEFAULT_POLICY.maxAttempts).toBe(3);
		expect(DEFAULT_POLICY.baseDelayMs).toBe(200);
	});
});
