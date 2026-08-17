/**
 * effect.ts — the imperative shell for fallible side effects.
 *
 * The project's rule is "functional core, imperative shell": every domain module is
 * pure TS (no Convex/Svelte imports) and a thin shell calls Convex on its behalf.
 * That shell has a shape that repeats — retry with backoff, a deadline per attempt,
 * typed terminal failure, an observability hook — and this module is that shape,
 * written once. Every retriable side effect (menu sync, QR rotation, stock decrement,
 * payment capture) is an `Effect`; the caller supplies the op, this module supplies
 * the retry/deadline/error discipline.
 *
 * Pure: `RetryPolicy` is data, `runEffect` is the only impure seam and is the one
 * place that catches, retries, and classifies. Tests inject a fake clock and a fake
 * op and assert the retry cadence without a network.
 */

/** How hard and how long to retry. Data only — no timers live here. */
export interface RetryPolicy {
	/** Attempts before giving up, including the first. 3 = try, retry, retry. */
	readonly maxAttempts: number;
	/** Base delay before the first retry, in ms. */
	readonly baseDelayMs: number;
	/** Each retry multiplies the delay by this (1 = fixed). */
	readonly backoffMultiplier: number;
	/** Hard cap on any single delay, in ms. */
	readonly maxDelayMs: number;
	/** Wall-clock deadline per attempt, in ms. The op must settle inside it. */
	readonly attemptTimeoutMs: number;
}

export const DEFAULT_POLICY: RetryPolicy = {
	maxAttempts: 3,
	baseDelayMs: 200,
	backoffMultiplier: 2,
	maxDelayMs: 5000,
	attemptTimeoutMs: 10_000,
};

/** A failure the op itself signalled as terminal — do not retry, surface it. */
export class TerminalEffectError extends Error {
	readonly cause: unknown;
	constructor(message: string, cause: unknown) {
		super(message);
		this.name = 'TerminalEffectError';
		this.cause = cause;
	}
}

/** Every attempt failed (or timed out) and the policy is exhausted. */
export class EffectExhaustedError extends Error {
	readonly attempts: number;
	readonly lastCause: unknown;
	constructor(attempts: number, lastCause: unknown) {
		super(`Effect exhausted after ${attempts} attempt(s)`);
		this.name = 'EffectExhaustedError';
		this.attempts = attempts;
		this.lastCause = lastCause;
	}
}

/**
 * Decide whether a thrown error is worth retrying. The shell passes the op's
 * thrown value here; return true to retry, false to throw `TerminalEffectError`
 * immediately. Default: retry anything that is not explicitly a `TerminalEffectError`.
 */
export type ShouldRetry = (error: unknown) => boolean;

const defaultShouldRetry: ShouldRetry = (error) => !(error instanceof TerminalEffectError);

/** Sleep for `ms` — the one place that touches the clock, injected in tests. */
export type SleepFn = (ms: number) => Promise<void>;

const realSleep: SleepFn = (ms) => new Promise((r) => setTimeout(r, ms));

/** Run `op` to completion or `attemptTimeoutMs` — whichever comes first. */
function withTimeout<T>(op: () => Promise<T>, ms: number): Promise<T> {
	return new Promise((resolve, reject) => {
		const t = setTimeout(() => reject(new Error(`attempt timed out after ${ms}ms`)), ms);
		op().then(
			(v) => {
				clearTimeout(t);
				resolve(v);
			},
			(e) => {
				clearTimeout(t);
				reject(e);
			}
		);
	});
}

function delayForAttempt(policy: RetryPolicy, attempt: number): number {
	// attempt is 0-based; the first retry (attempt 1) waits baseDelay.
	const raw = policy.baseDelayMs * Math.pow(policy.backoffMultiplier, attempt - 1);
	return Math.min(raw, policy.maxDelayMs);
}

/**
 * Run a fallible op under a retry policy. Attempts up to `maxAttempts` times,
 * each bounded by `attemptTimeoutMs`, with exponential backoff between retries.
 * A `TerminalEffectError` from the op short-circuits; anything else is retried
 * until the policy is exhausted, then `EffectExhaustedError` is thrown.
 *
 * `onAttempt` is an observability hook (log/metric) fired before each attempt with
 * the 1-based attempt number — the one place a failure is logged observably.
 */
export async function runEffect<T>(
	op: () => Promise<T>,
	policy: RetryPolicy = DEFAULT_POLICY,
	opts: {
		shouldRetry?: ShouldRetry;
		sleep?: SleepFn;
		onAttempt?: (attempt: number) => void;
	} = {}
): Promise<T> {
	const { shouldRetry = defaultShouldRetry, sleep = realSleep, onAttempt } = opts;
	let lastCause: unknown;
	for (let attempt = 1; attempt <= policy.maxAttempts; attempt++) {
		onAttempt?.(attempt);
		try {
			return await withTimeout(op, policy.attemptTimeoutMs);
		} catch (error) {
			lastCause = error;
			const retriable = shouldRetry(error);
			const hasMore = attempt < policy.maxAttempts;
			if (!retriable || !hasMore) break;
			await sleep(delayForAttempt(policy, attempt));
		}
	}
	if (lastCause instanceof TerminalEffectError) throw lastCause;
	throw new EffectExhaustedError(policy.maxAttempts, lastCause);
}
