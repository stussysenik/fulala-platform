import { describe, it, expect } from 'vitest';
import { qrRotationEffect, type QrRotationTable } from './qrRotationEffect';
import { TerminalEffectError } from '../../src/lib/effect';

/**
 * The scheduled rotation pass (qr-rotation spec): a pass over due and not-due
 * tables rotates exactly the due ones; a transient failure retries; a hard
 * failure logs the table and moves on without aborting the pass.
 */

const HOUR = 3_600_000;

function tables(spec: Array<[string, number | null]>): QrRotationTable[] {
	return spec.map(([id, ageHours]) => ({
		id,
		activeCode: ageHours === null ? null : { createdAt: Date.now() - ageHours * HOUR }
	}));
}

function harness(rows: QrRotationTable[], failFirstAttemptOf = new Set<string>()) {
	let calls = 0;
	const rotated: string[] = [];
	const sleeps: number[] = [];
	const handlers = {
		listTables: async () => rows,
		rotateTable: async (tableId: string) => {
			calls++;
			if (failFirstAttemptOf.has(tableId) && calls <= 1 + [...failFirstAttemptOf].indexOf(tableId)) {
				throw new Error('transient write failure');
			}
			rotated.push(tableId);
			return true;
		}
	};
	return { handlers, rotated, sleeps };
}

describe('qrRotationEffect', () => {
	it('rotates exactly the due tables and skips the rest', async () => {
		const rows = [
			...tables([
				['due_a', 25],
				['due_b', 24],
				['due_c', 49]
			]),
			...tables([
				['fresh_a', 2],
				['fresh_b', 23.9]
			])
		];
		const events: string[] = [];
		const result = await qrRotationEffect(harness(rows).handlers, {
			onEvent: (e) => events.push(e.type)
		});

		expect(result.rotated).toBe(3);
		expect(result.skipped).toBe(2);
		expect(result.failures).toHaveLength(0);
		expect(events.filter((e) => e === 'rotated')).toHaveLength(3);
	});

	it('retries a transient write failure and still rotates that table once', async () => {
		const rows = tables([['flaky', 30]]);
		let attempts = 0;
		const sleeps: number[] = [];
		const result = await qrRotationEffect(
			{
				listTables: async () => rows,
				rotateTable: async () => {
					attempts++;
					if (attempts === 1) throw new Error('blip');
					return true;
				}
			},
			{ policy: { maxAttempts: 3, baseDelayMs: 1, backoffMultiplier: 2, maxDelayMs: 10, attemptTimeoutMs: 100 }, sleep: async (ms) => void sleeps.push(ms) }
		);

		expect(attempts).toBe(2);
		expect(result.rotated).toBe(1);
		expect(sleeps.length).toBe(1);
		expect(result.failures).toHaveLength(0);
	});

	it('logs a hard-failing table and rotates the others', async () => {
		const rows = tables([
			['dead', 48],
			['fine', 48]
		]);
		const result = await qrRotationEffect(
			{
				listTables: async () => rows,
				rotateTable: async (id) => {
					if (id === 'dead') throw new TerminalEffectError('hard failure', new Error('nope'));
					return true;
				}
			},
			{ policy: { maxAttempts: 3, baseDelayMs: 1, backoffMultiplier: 2, maxDelayMs: 10, attemptTimeoutMs: 100 } }
		);

		expect(result.rotated).toBe(1);
		expect(result.failures).toEqual([{ tableId: 'dead', error: 'hard failure' }]);
	});
});
