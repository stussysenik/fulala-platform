/**
 * Print-queue logic — the pure core of job claiming and retry. No Convex: these are
 * functions over a `PrintJob` shape, so the concurrency-critical decisions (who gets the
 * next job, when a failure retries vs. gives up) are unit-testable without the Node
 * runtime. `convex/print.ts` runs these decisions; the tests prove them.
 *
 * Status lifecycle: `queued → printing → done` (success) · `printing → queued` (retryable
 * failure) · `printing → failed` (past maxAttempts). `done` and `failed` are terminal.
 */

export type PrintJobStatus = 'queued' | 'printing' | 'done' | 'failed';

export interface PrintJob {
	id: string;
	status: PrintJobStatus;
	attempts: number;
	maxAttempts: number;
	createdAt: number;
	claimedAt: number | null;
}

export interface QueueConfig {
	maxAttempts: number;
}

export const DEFAULT_QUEUE_CONFIG: QueueConfig = { maxAttempts: 3 };

/** True for the two states that never move again. */
export function isTerminal(job: PrintJob): boolean {
	return job.status === 'done' || job.status === 'failed';
}

/**
 * The next job to claim — the oldest `queued` job (by `createdAt`). Returns null when
 * nothing is claimable. This is the ordering decision; the *claim* is a status transition
 * the caller applies atomically (see `claimJob`), so two drainers resolving this to the
 * same row serialize on the patch and exactly one wins.
 */
export function claimNextJob(jobs: PrintJob[], now: number = Date.now()): PrintJob | null {
	let best: PrintJob | null = null;
	for (const j of jobs) {
		if (j.status !== 'queued') continue;
		if (best === null || j.createdAt < best.createdAt) best = j;
	}
	if (best === null) return null;
	// The claim is a transition; `now` stamps it for audit/observability.
	return { ...best, status: 'printing', claimedAt: now };
}

/**
 * Given a job currently `printing` and the outcome of printing it, the next status and
 * attempts. A success → `done`. A failure under the bound → `queued` (retry, attempts+1);
 * at/over the bound → `failed` (terminal). Any other input is a no-op return so a mis-called
 * decision can't corrupt state.
 */
export function nextStatus(
	job: PrintJob,
	ok: boolean,
	cfg: QueueConfig = DEFAULT_QUEUE_CONFIG,
): { status: PrintJobStatus; attempts: number } {
	if (job.status !== 'printing') return { status: job.status, attempts: job.attempts };
	if (ok) return { status: 'done', attempts: job.attempts };
	const attempts = job.attempts + 1;
	// The bound lives on the job (set at enqueue, defaults to cfg); the cfg arg
	// is only a fallback for callers that pass a bare decision without one.
	const bound = job.maxAttempts ?? cfg.maxAttempts;
	return attempts >= bound
		? { status: 'failed', attempts }
		: { status: 'queued', attempts };
}

/** Convenience: should this (printing, failed) job be retried? */
export function shouldRetry(
	job: PrintJob,
	cfg: QueueConfig = DEFAULT_QUEUE_CONFIG,
): boolean {
	return job.status === 'printing' && job.attempts + 1 < cfg.maxAttempts;
}
