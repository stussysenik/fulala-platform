import { describe, expect, it } from 'vitest';
import {
	menuSyncEffect,
	SYNC_POLICY,
	type MenuSyncHandlers,
	type SyncEvent,
} from './menuSyncEffect';
import type { LiveMenuItem } from '../../src/lib/menu/normalize';

/** A fake clock that advances by a fixed step each call, for stable durations. */
function fakeClock(start = 1_000_000, step = 100) {
	let t = start;
	return () => {
		const v = t;
		t += step;
		return v;
	};
}

/** A no-op sleep so retries resolve instantly in tests. */
const noSleep = async () => {};

const goodPayload: LiveMenuItem[] = [
	{ name: 'Kuriakové knedlíky', price: 180, categoryId: 'cat_main', isAvailable: true },
];

function makeHandlers(overrides: Partial<MenuSyncHandlers>): MenuSyncHandlers {
	return {
		fetchLiveMenu: async () => goodPayload,
		applyMenuSync: async () => ({ created: 0, updated: 0, archived: 0 }),
		recordLog: async () => {},
		...overrides,
	};
}

function collectEvents(handlers: MenuSyncHandlers, opts = {}) {
	const events: SyncEvent[] = [];
	const onEvent = (e: SyncEvent) => events.push(e);
	return {
		events,
		run: () =>
			menuSyncEffect(handlers, {
				sleep: noSleep,
				now: fakeClock(),
				onEvent,
				...opts,
			}),
	};
}

describe('menuSyncEffect — success path', () => {
	it('fetches, normalizes, writes, and emits one success event', async () => {
		const written: LiveMenuItem[][] = [];
		const { events, run } = collectEvents(
			makeHandlers({
				applyMenuSync: async (items) => {
					written.push(items);
					return { created: items.length, updated: 0, archived: 0 };
				},
			})
		);

		const result = await run();

		expect(result.status).toBe('succeeded');
		expect(result.itemCount).toBe(1);
		expect(written).toHaveLength(1);
		expect(written[0][0].name).toBe('Kuriakové knedlíky');

		const types = events.map((e) => e.type);
		expect(types).toContain('start');
		expect(types).toContain('success');
		expect(types).not.toContain('failed');
	});

	it('records a duration using the injected clock', async () => {
		const { run } = collectEvents(makeHandlers({}));
		const result = await run();
		expect(result.durationMs).toBeGreaterThan(0);
	});
});

describe('menuSyncEffect — transient failure then success (task 2.2)', () => {
	it('retries on attempts 1–2, then succeeds with no failed event', async () => {
		let call = 0;
		const { events, run } = collectEvents(
			makeHandlers({
				fetchLiveMenu: async () => {
					call += 1;
					if (call < 3) throw new Error('transient network blip');
					return goodPayload;
				},
				applyMenuSync: async (items) => ({ created: items.length, updated: 0, archived: 0 }),
			})
		);

		const result = await run();

		expect(result.status).toBe('succeeded');
		expect(result.attempts).toBe(3);
		expect(call).toBe(3);

		const types = events.map((e) => e.type);
		expect(types).toContain('success');
		expect(types).not.toContain('failed');
		// Three attempt events, one per try.
		expect(events.filter((e) => e.type === 'attempt').map((e) => e.attempt)).toEqual([1, 2, 3]);
	});
});

describe('menuSyncEffect — all retries exhausted (task 2.3)', () => {
	it('returns failed with attempt count and last error, and does NOT throw', async () => {
		const boom = new Error('live menu service unreachable');
		const { events, run } = collectEvents(
			makeHandlers({
				fetchLiveMenu: async () => {
					throw boom;
				},
			})
		);

		// Must not throw — the spec requires a `failed` result, not an exception.
		const result = await run();

		expect(result.status).toBe('failed');
		expect(result.attempts).toBe(SYNC_POLICY.maxAttempts);
		expect(result.error).toContain('unreachable');
		expect(result.itemCount).toBe(0);

		const types = events.map((e) => e.type);
		expect(types).toContain('failed');
		expect(types).not.toContain('success');

		const failed = events.find((e) => e.type === 'failed')!;
		expect(failed.attempts).toBe(SYNC_POLICY.maxAttempts);
		expect(failed.error).toContain('unreachable');
	});

	it('never calls applyMenuSync when every fetch fails', async () => {
		let wrote = false;
		const { run } = collectEvents(
			makeHandlers({
				fetchLiveMenu: async () => {
					throw new Error('down');
				},
				applyMenuSync: async () => {
					wrote = true;
					return { created: 0, updated: 0, archived: 0 };
				},
			})
		);
		await run();
		expect(wrote).toBe(false);
	});
});

describe('menuSyncEffect — non-200 is a retried failure, not success (task 2.4)', () => {
	it('treats a thrown non-200 as retried, and fails after exhaustion', async () => {
		let call = 0;
		const { events, run } = collectEvents(
			makeHandlers({
				fetchLiveMenu: async () => {
					call += 1;
					const err = new Error('HTTP 503');
					throw err;
				},
			})
		);

		const result = await run();

		// Retried to exhaustion, never succeeded.
		expect(result.status).toBe('failed');
		expect(call).toBe(SYNC_POLICY.maxAttempts);
		expect(events.some((e) => e.type === 'success')).toBe(false);
	});
});

describe('menuSyncEffect — invalid payload is terminal (no retry)', () => {
	it('does not retry a bad payload and reports invalid', async () => {
		let call = 0;
		const { events, run } = collectEvents(
			makeHandlers({
				fetchLiveMenu: async () => {
					call += 1;
					// Missing required `name` — normalize will reject.
					return [{ price: 180, categoryId: 'cat_main', isAvailable: true }];
				},
			})
		);

		const result = await run();

		expect(result.status).toBe('invalid');
		// Terminal: fetched exactly once, never retried.
		expect(call).toBe(1);
		expect(events.filter((e) => e.type === 'attempt')).toHaveLength(1);
		expect(events.some((e) => e.type === 'invalid')).toBe(true);
		expect(events.some((e) => e.type === 'success')).toBe(false);
	});

	it('aborts before any DB write when the payload fails to parse (task 3.4)', async () => {
		let writeCalls = 0;
		const { run } = collectEvents(
			makeHandlers({
				fetchLiveMenu: async () => [
					// Missing required `name` and `categoryId` — normalize rejects.
					{ price: 180, isAvailable: true },
				],
				applyMenuSync: async () => {
					writeCalls += 1;
					return { created: 0, updated: 0, archived: 0 };
				},
			})
		);

		const result = await run();

		expect(result.status).toBe('invalid');
		expect(writeCalls).toBe(0);
	});
});
