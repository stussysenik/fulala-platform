/**
 * menuSyncEffect.ts — the imperative shell that runs the menu sync.
 *
 * Architecture (functional core, imperative shell):
 *   - `src/lib/menu/normalize.ts` is the pure core: it validates and maps the
 *     live payload onto the schema shape, or throws `MenuNormalizationError`.
 *   - `src/lib/effect.ts` is the generic retry/deadline shell.
 *   - THIS file is the domain-specific shell that wires them: it fetches the
 *     live menu, runs it through the pure normalizer inside the retry effect,
 *     then writes the result. Retry is for transient network failures; a bad
 *     payload is converted to a TERMINAL failure so we never retry garbage, and
 *     we never write a partial mirror.
 *
 * Everything impure is injected: `fetchLiveMenu`, `applyMenuSync`, the clock,
 * the sleep, and the observability hook. The function itself is plain async and
 * safe to unit-test with fakes, and safe to call from a Convex mutation or a
 * scheduled job.
 */

import {
	type RetryPolicy,
	type ShouldRetry,
	type SleepFn,
	TerminalEffectError,
	EffectExhaustedError,
	runEffect,
} from '../../src/lib/effect';
import {
	normalizeLiveMenu,
	MenuNormalizationError,
	type LiveMenuItem,
	type NormalizedItem,
} from '../../src/lib/menu/normalize';

/** Retry policy tuned for a network fetch against the live menu service. */
export const SYNC_POLICY: RetryPolicy = {
	maxAttempts: 3,
	baseDelayMs: 500,
	backoffMultiplier: 2,
	maxDelayMs: 5000,
	attemptTimeoutMs: 15_000,
};

export interface MenuSyncHandlers {
	/**
	 * Fetch the live menu from the authoritative service. MUST throw on a
	 * non-200 response or any transport error — those are the retriable failures.
	 */
	fetchLiveMenu: () => Promise<LiveMenuItem[]>;
	/**
	 * Write the normalized items into the mirror. Called exactly once, only
	 * after a successful fetch+normalize. Throws on write failure (terminal).
	 * Returns the per-bucket counts so the log can record what changed.
	 */
	applyMenuSync: (items: NormalizedItem[]) => Promise<{
		created: number;
		updated: number;
		archived: number;
	}>;
	/**
	 * Append one row to the sync log. Called once per run with the final
	 * outcome, regardless of success/failure/invalid. Injected so the effect
	 * stays free of Convex context and stays unit-testable with a fake.
	 */
	recordLog: (entry: {
		status: 'succeeded' | 'unchanged' | 'failed' | 'invalid';
		itemCount: number;
		created: number;
		updated: number;
		archived: number;
		error?: string;
		attemptCount: number;
		durationMs: number;
		syncedAt: number;
	}) => Promise<void>;
}

export type SyncEvent =
	| { type: 'start' }
	| { type: 'attempt'; attempt: number }
	| { type: 'success'; itemCount: number; attempts: number; durationMs: number }
	| { type: 'failed'; attempts: number; durationMs: number; error: string }
	| { type: 'invalid'; error: string; durationMs: number };

export interface MenuSyncResult {
	status: 'succeeded' | 'unchanged' | 'failed' | 'invalid';
	itemCount: number;
	attempts: number;
	durationMs: number;
	error?: string;
}

/** A bad payload is terminal — never retry garbage. */
const shouldRetrySync: ShouldRetry = (error) => !(error instanceof TerminalEffectError);

/**
 * Run one menu-sync cycle. Never throws: every outcome is returned as a
 * `MenuSyncResult` and emitted as a structured event, so the caller (a
 * mutation, a scheduled job) can record it and move on.
 */
export async function menuSyncEffect(
	handlers: MenuSyncHandlers,
	opts: {
		policy?: RetryPolicy;
		sleep?: SleepFn;
		now?: () => number;
		onEvent?: (event: SyncEvent) => void;
	} = {}
): Promise<MenuSyncResult> {
	const { fetchLiveMenu, applyMenuSync, recordLog } = handlers;
	const { policy = SYNC_POLICY, sleep, now = Date.now, onEvent } = opts;

	const emit = (event: SyncEvent) => onEvent?.(event);
	emit({ type: 'start' });

	const startedAt = now();
	let attempts = 0;

	// Fetch + normalize is the retriable unit. A transport error is retried;
	// a normalization error is terminal (converted below) so bad data is never
	// retried and never written.
	let normalized: NormalizedItem[];
	try {
		const raw = await runEffect(
			async () => {
				const items = await fetchLiveMenu();
				try {
					return normalizeLiveMenu(items);
				} catch (error) {
					if (error instanceof MenuNormalizationError) {
						throw new TerminalEffectError(
							`invalid live menu payload: ${error.message}`,
							error
						);
					}
					throw error;
				}
			},
			policy,
			{
				sleep,
				shouldRetry: shouldRetrySync,
				onAttempt: (n) => {
					attempts = n;
					emit({ type: 'attempt', attempt: n });
				},
			}
		);
		normalized = raw;
	} catch (error) {
		const durationMs = now() - startedAt;

		if (error instanceof TerminalEffectError) {
			const message = error.message;
			emit({ type: 'invalid', error: message, durationMs });
			return { status: 'invalid', itemCount: 0, attempts, durationMs, error: message };
		}

		// Prefer the underlying cause — EffectExhaustedError's own message is just
		// "exhausted after N attempts"; the cause is the actual last error.
		const cause = error instanceof EffectExhaustedError ? error.lastCause : error;
		const message = cause instanceof Error ? cause.message : String(cause);
		const attemptCount = error instanceof EffectExhaustedError ? error.attempts : attempts;
		emit({ type: 'failed', attempts: attemptCount, durationMs, error: message });
		await recordLog({
			status: 'failed',
			itemCount: 0,
			created: 0,
			updated: 0,
			archived: 0,
			error: message,
			attemptCount,
			durationMs,
			syncedAt: now(),
		});
		return { status: 'failed', itemCount: 0, attempts: attemptCount, durationMs, error: message };
	}

	// Write the mirror. Terminal on failure — not retrying a transaction.
	const write = await applyMenuSync(normalized);

	const durationMs = now() - startedAt;
	// A sync that writes nothing is logged as `unchanged` (distinct from
	// `succeeded` so the admin surface can tell "nothing to do" from "updated").
	// Per spec: "A sync that sees no change on the live menu writes no item rows
	// and logs a no-op."
	const noop = write.created === 0 && write.updated === 0 && write.archived === 0;
	const status: MenuSyncResult['status'] = noop ? 'unchanged' : 'succeeded';
	emit({ type: 'success', itemCount: normalized.length, attempts, durationMs });
	await recordLog({
		status,
		itemCount: normalized.length,
		created: write.created,
		updated: write.updated,
		archived: write.archived,
		attemptCount: attempts,
		durationMs,
		syncedAt: now(),
	});
	return { status, itemCount: normalized.length, attempts, durationMs };
}
