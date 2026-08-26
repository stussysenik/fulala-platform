/**
 * qrRotationEffect.ts — the imperative shell for the scheduled QR rotation pass.
 *
 * Architecture (functional core, imperative shell), mirroring menuSyncEffect:
 *   - `src/lib/qr/rotation.ts` is the pure core (is this table due?).
 *   - `src/lib/effect.ts` is the generic retry/deadline shell.
 *   - THIS file wires them: it walks every active table, rotates the due ones
 *     inside the retry effect, and logs per-table failures without aborting
 *     the pass. Everything impure is injected (`listTables`, `rotateTable`,
 *     clock, sleep), so it unit-tests with fakes and runs from a cron.
 */

import {
	EffectExhaustedError,
	TerminalEffectError,
	runEffect,
	type RetryPolicy,
	type SleepFn
} from '../../src/lib/effect';
import {
	DEFAULT_ROTATION_INTERVAL_MS,
	shouldRotate,
	type ActiveCodeAge
} from '../../src/lib/qr/rotation';

/** One active table as the pass sees it: id + its current code age (null = none). */
export interface QrRotationTable {
	readonly id: string;
	readonly activeCode: ActiveCodeAge | null;
}

export interface QrRotationHandlers {
	/** Snapshot of every table eligible for rotation. */
	listTables: () => Promise<QrRotationTable[]>;
	/**
	 * Mint a fresh code for one table. MUST throw on write failure — that throw
	 * is what the retry effect retries. Idempotency comes from the interval
	 * guard inside the mutation, not from here.
	 */
	rotateTable: (tableId: string) => Promise<unknown>;
}

export type QrRotationEvent =
	| { type: 'start'; tables: number }
	| { type: 'rotated'; tableId: string }
	| { type: 'skipped'; tableId: string }
	| { type: 'failed'; tableId: string; attempts: number; error: string };

export interface QrRotationResult {
	rotated: number;
	skipped: number;
	failures: Array<{ tableId: string; error: string }>;
}

const RETRYABLE = (error: unknown) => !(error instanceof TerminalEffectError);

/**
 * Run one "rotate all due tables" pass. Never throws: every per-table outcome
 * lands in the returned counts or in `failures`, so a single bad table costs
 * one log line, never the rest of the restaurant's codes.
 */
export async function qrRotationEffect(
	handlers: QrRotationHandlers,
	opts: {
		intervalMs?: number;
		policy?: RetryPolicy;
		sleep?: SleepFn;
		now?: () => number;
		onEvent?: (event: QrRotationEvent) => void;
	} = {}
): Promise<QrRotationResult> {
	const { intervalMs = DEFAULT_ROTATION_INTERVAL_MS, policy, sleep, now = Date.now, onEvent } = opts;
	const emit = (event: QrRotationEvent) => onEvent?.(event);

	const tables = await handlers.listTables();
	emit({ type: 'start', tables: tables.length });

	let rotated = 0;
	let skipped = 0;
	const failures: QrRotationResult['failures'] = [];

	for (const t of tables) {
		if (!shouldRotate(t.activeCode, intervalMs, now())) {
			skipped++;
			emit({ type: 'skipped', tableId: t.id });
			continue;
		}
		try {
			await runEffect(() => handlers.rotateTable(t.id), policy, { sleep, shouldRetry: RETRYABLE });
			rotated++;
			emit({ type: 'rotated', tableId: t.id });
		} catch (error) {
			const attempts = error instanceof EffectExhaustedError ? error.attempts : 1;
			const cause = error instanceof EffectExhaustedError ? error.lastCause : error;
			const message = cause instanceof Error ? cause.message : String(cause);
			failures.push({ tableId: t.id, error: message });
			emit({ type: 'failed', tableId: t.id, attempts, error: message });
		}
	}

	return { rotated, skipped, failures };
}
