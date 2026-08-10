import { describe, it, expect } from 'vitest';
import {
	claimNextJob,
	nextStatus,
	shouldRetry,
	isTerminal,
	type PrintJob,
	DEFAULT_QUEUE_CONFIG,
} from './queue';

function job(p: Partial<PrintJob>): PrintJob {
	return {
		id: p.id ?? 'j',
		status: p.status ?? 'queued',
		attempts: p.attempts ?? 0,
		maxAttempts: p.maxAttempts ?? DEFAULT_QUEUE_CONFIG.maxAttempts,
		createdAt: p.createdAt ?? 0,
		claimedAt: p.claimedAt ?? null,
	};
}

describe('claimNextJob — oldest-first, queued only', () => {
	it('returns the oldest queued job', () => {
		const jobs = [
			job({ id: 'a', createdAt: 300 }),
			job({ id: 'b', createdAt: 100 }),
			job({ id: 'c', createdAt: 200 }),
		];
		const got = claimNextJob(jobs, 9999);
		expect(got?.id).toBe('b');
	});

	it('transitions the claimed job to printing and stamps claimedAt', () => {
		const got = claimNextJob([job({ id: 'b', createdAt: 100 })], 42);
		expect(got?.status).toBe('printing');
		expect(got?.claimedAt).toBe(42);
	});

	it('does not claim a non-queued job', () => {
		const jobs = [
			job({ id: 'a', status: 'done', createdAt: 100 }),
			job({ id: 'b', status: 'printing', createdAt: 200 }),
		];
		expect(claimNextJob(jobs)).toBeNull();
	});

	it('returns null on an empty queue', () => {
		expect(claimNextJob([])).toBeNull();
	});
});

describe('nextStatus — success and retry/terminate on failure', () => {
	it('a successful print is terminal done', () => {
		const r = nextStatus(job({ status: 'printing', attempts: 1 }), true);
		expect(r.status).toBe('done');
		expect(r.attempts).toBe(1);
	});

	it('a failure under the bound retries (queued, attempts+1)', () => {
		const r = nextStatus(job({ status: 'printing', attempts: 0 }), false);
		expect(r.status).toBe('queued');
		expect(r.attempts).toBe(1);
	});

	it('a failure at the bound is terminal failed', () => {
		const r = nextStatus(job({ status: 'printing', attempts: 2, maxAttempts: 3 }), false);
		expect(r.status).toBe('failed');
		expect(r.attempts).toBe(3);
	});

	it('is a no-op for a non-printing job (cannot corrupt state)', () => {
		const r = nextStatus(job({ status: 'queued', attempts: 0 }), false);
		expect(r.status).toBe('queued');
		expect(r.attempts).toBe(0);
	});
});

describe('shouldRetry + isTerminal', () => {
	it('retries before the bound, gives up at it', () => {
		expect(shouldRetry(job({ status: 'printing', attempts: 0, maxAttempts: 3 }))).toBe(true);
		expect(shouldRetry(job({ status: 'printing', attempts: 2, maxAttempts: 3 }))).toBe(false);
	});

	it('done and failed are terminal; queued/printing are not', () => {
		expect(isTerminal(job({ status: 'done' }))).toBe(true);
		expect(isTerminal(job({ status: 'failed' }))).toBe(true);
		expect(isTerminal(job({ status: 'queued' }))).toBe(false);
		expect(isTerminal(job({ status: 'printing' }))).toBe(false);
	});
});
