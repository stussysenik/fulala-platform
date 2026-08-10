import { describe, it, expect, beforeEach } from "vitest";
import { enqueuePrintJob, claimNextJob_, resolveJob } from "./print";
import { makeFakeDb, callMutation, type Row } from "./_test/fakeDb";
import type { PrintJobStatus } from "../src/lib/domain/print/queue";

/**
 * Print-queue backend (openspec kitchen-printing). Drives the REAL mutation
 * handlers (`enqueuePrintJob`, `claimNextJob_`, `resolveJob`) under a recording
 * fake db — real by_generation lookup, real status transitions, real ledger
 * append — so the dispatch rules (idempotency, fair claim, retry-then-give-up)
 * are proven against the production handlers, not mocks.
 */

const ORDER: Row = {
	_id: "order_1",
	dailyNumber: 42,
	tableNumber: "7",
	orderType: "dine_in",
	fulfilment: "eat_in",
	paymentMethod: "card",
	items: [
		{ name: "Kure na kari", quantity: 2, note: null },
		{ name: "Miso polévka", quantity: 1, note: "extra tofu" },
	],
	total: 36000,
	createdAt: 1_700_000_000_000,
};

function order(over: Partial<Row> = {}): Row {
	return { ...ORDER, ...over };
}

describe("print queue backend", () => {
	let db: ReturnType<typeof makeFakeDb>;
	let ctx: { db: ReturnType<typeof makeFakeDb> };

	beforeEach(() => {
		db = makeFakeDb({ customerOrders: [order()] });
		ctx = { db };
	});

	it("enqueues a queued job and snapshots the printable payload", async () => {
		const id = await callMutation(
			enqueuePrintJob,
			ctx,
			{ orderId: ORDER._id, jobType: "kitchen_ticket", generation: "tk:42" },
		);
		expect(typeof id).toBe("string");
		const jobs = db.inserts.filter((i) => i.table === "printJobs");
		expect(jobs).toHaveLength(1);
		expect(jobs[0].doc).toMatchObject({
			status: "queued",
			jobType: "kitchen_ticket",
			generation: "tk:42",
			attempts: 0,
		});
		// Payload is the snapshotted kitchen-ticket shape the drainer renders.
		const payload = jobs[0].doc.payload as { orderNumber: string; items: unknown[] };
		expect(payload.orderNumber).toBe("#42");
		expect(payload.items).toHaveLength(2);
	});

	it("is idempotent on (orderId, jobType, generation) — a retried submit returns the same job", async () => {
		const first = await callMutation(
			enqueuePrintJob,
			ctx,
			{ orderId: ORDER._id, jobType: "kitchen_ticket", generation: "tk:42" },
		);
		const second = await callMutation(
			enqueuePrintJob,
			ctx,
			{ orderId: ORDER._id, jobType: "kitchen_ticket", generation: "tk:42" },
		);
		expect(second).toBe(first);
		expect(db.inserts.filter((i) => i.table === "printJobs")).toHaveLength(1);
	});

	it("a fresh generation for the same order is a distinct job (re-print)", async () => {
		await callMutation(enqueuePrintJob, ctx, {
			orderId: ORDER._id,
			jobType: "kitchen_ticket",
			generation: "tk:42",
		});
		await callMutation(enqueuePrintJob, ctx, {
			orderId: ORDER._id,
			jobType: "kitchen_ticket",
			generation: "reprint:999:order_1",
		});
		expect(db.inserts.filter((i) => i.table === "printJobs")).toHaveLength(2);
	});

	it("claim transitions the oldest queued job to printing; empty queue yields null", async () => {
		await callMutation(enqueuePrintJob, ctx, {
			orderId: ORDER._id,
			jobType: "kitchen_ticket",
			generation: "tk:42",
		});
		const claimed = await callMutation<
			{},
			{ status: PrintJobStatus; claimedAt: number | null } | null
		>(claimNextJob_, ctx, {});
		expect(claimed).not.toBeNull();
		expect(claimed?.status).toBe("printing");
		expect(claimed?.claimedAt).toBeTypeOf("number");
		// Second claim finds nothing queued.
		const again = await callMutation(claimNextJob_, ctx, {});
		expect(again).toBeNull();
	});

	it("resolve success → done and appends a `printed` ledger event", async () => {
		const jobId = await callMutation(enqueuePrintJob, ctx, {
			orderId: ORDER._id,
			jobType: "receipt",
			generation: "rc:pi_123",
		});
		await callMutation(claimNextJob_, ctx, {});
		await callMutation(resolveJob, ctx, { jobId, ok: true });

		const job = await db.get(jobId as string);
		expect(job?.status).toBe("done");
		const printed = db.inserts.filter(
			(i) => i.table === "orderLedger" && (i.doc as unknown as { action: string }).action === "printed",
		);
		expect(printed).toHaveLength(1);
		expect(printed[0].doc).toMatchObject({ action: "printed" });
	});

	it("resolve failure under the bound retries (queued, attempts+1); at the bound → terminal failed", async () => {
		const jobId = await callMutation(enqueuePrintJob, ctx, {
			orderId: ORDER._id,
			jobType: "kitchen_ticket",
			generation: "tk:42",
			maxAttempts: 2,
		});
		// First failure: 0 → 1, still retryable → re-queued.
		await callMutation(claimNextJob_, ctx, {});
		await callMutation(resolveJob, ctx, { jobId, ok: false, error: "timeout" });
		let job = await db.get(jobId as string);
		expect(job?.status).toBe("queued");
		expect(job?.attempts).toBe(1);
		// Second failure: 1 → 2 = maxAttempts → terminal failed, no ledger event.
		await callMutation(claimNextJob_, ctx, {});
		await callMutation(resolveJob, ctx, { jobId, ok: false, error: "timeout" });
		job = await db.get(jobId as string);
		expect(job?.status).toBe("failed");
		expect(job?.attempts).toBe(2);
		expect(db.inserts.filter(
			(i) => i.table === "orderLedger" && (i.doc as unknown as { action: string }).action === "printed",
		)).toHaveLength(0);
	});

	it("resolve is a no-op on a non-printing job (status stability)", async () => {
		const jobId = await callMutation(enqueuePrintJob, ctx, {
			orderId: ORDER._id,
			jobType: "kitchen_ticket",
			generation: "tk:42",
		});
		// Never claimed (still queued) — resolve must not move it.
		await callMutation(resolveJob, ctx, { jobId, ok: true });
		const job = await db.get(jobId as string);
		expect(job?.status).toBe("queued");
	});
});
