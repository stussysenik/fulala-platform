import { internalMutation, mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireRole, KITCHEN_PLUS } from "./auth";
import { claimNextJob, nextStatus } from "../src/lib/domain/print/queue";
import { appendLedgerEvent } from "./orderLedger";
import type { Doc, Id } from "./_generated/dataModel";
import type { KitchenTicket, ReceiptOrder } from "../src/lib/domain/print/render";

// The hardware seam (PrinterTransport / NoopTransport / EscPosTransport) and the
// Node-only drain action live in `convex/printDrain.ts` (`"use node"`). This file
// holds the queue mutations; keeping them out of the Node bundle means the print
// SDK is never imported into a mutation's server runtime.

/**
 * Kitchen printing — the dispatch half of the board. Board events (submit / settle /
 * re-print) call `enqueuePrintJob`; a drainer (Day 3) claims queued jobs and pushes
 * them to the configured printer. Printing is a *consequence* and never mutates order
 * state — the order, board, and ledger are the truth; paper is a side effect.
 *
 * Idempotency: a job is keyed on `(orderId, jobType, generation)`. The generation is a
 * token the caller derives from the triggering event (the submit's dailyNumber, the
// settlement's payment reference, a re-print timestamp), so a retried submit or a
 * replayed webhook finds the job already queued and returns it — never a duplicate.
 * Same philosophy as `orderPayments.by_reference`.
 */

/** Snapshot the order into the kitchen-ticket printable shape (mirrors `listKitchen`). */
function kitchenPayload(order: Doc<"customerOrders">): KitchenTicket {
	return {
		orderId: order._id,
		orderNumber: order.dailyNumber != null ? `#${order.dailyNumber}` : null,
		tableNumber: order.tableNumber ?? null,
		orderType: order.orderType ?? "dine_in",
		fulfilment: order.fulfilment ?? "eat_in",
		items: order.items.map((i) => ({ name: i.name, quantity: i.quantity, note: i.note ?? null })),
		dailyNumber: order.dailyNumber ?? null,
		createdAt: order.createdAt,
	};
}

/** Snapshot the order into the receipt shape from its post-settlement fields. */
function receiptPayload(order: Doc<"customerOrders">): ReceiptOrder {
	return {
		orderId: order._id,
		orderNumber: order.dailyNumber != null ? `#${order.dailyNumber}` : null,
		tableNumber: order.tableNumber ?? null,
		items: order.items.map((i) => ({ name: i.name, quantity: i.quantity })),
		tender: order.paymentMethod ?? "cash",
		total: order.amountPaid ?? order.total,
		currency: "CZK",
		paidAt: order.paidAt ?? null,
	};
}

/**
 * Idempotently enqueue a print job. Returns the existing job id if one for this
 * (orderId, jobType, generation) is already present (any status), else inserts a fresh
 * `queued` job and returns its id. The payload is snapshotted from the order now, so the
 * drainer never re-reads a mutable row.
 */
export const enqueuePrintJob = mutation({
	args: {
		token: v.optional(v.string()),
		orderId: v.id("customerOrders"),
		jobType: v.union(v.literal("kitchen_ticket"), v.literal("receipt")),
		generation: v.string(),
		maxAttempts: v.optional(v.number()),
	},
	handler: async (ctx, { orderId, jobType, generation, maxAttempts }) => {
		const existing = await ctx.db
			.query("printJobs")
			.withIndex("by_generation", (q) =>
				q.eq("orderId", orderId).eq("jobType", jobType).eq("generation", generation),
			)
			.unique();
		if (existing) return existing._id;

		const order = await ctx.db.get(orderId);
		if (!order) throw new Error("Order not found");
		const payload =
			jobType === "kitchen_ticket" ? kitchenPayload(order) : receiptPayload(order);

		const now = Date.now();
		const id = await ctx.db.insert("printJobs", {
			orderId,
			jobType,
			generation,
			status: "queued",
			attempts: 0,
			maxAttempts: maxAttempts ?? 3,
			payload,
			error: undefined,
			claimedAt: undefined,
			createdAt: now,
			updatedAt: now,
		});
		return id;
	},
});

/**
 * Claim the next queued job for printing — the concurrency mutex. Reads the oldest
 * `queued` job (by `createdAt`), transitions it to `printing`, and returns it, or null
 * when the queue is empty. The claim is a status *transition*, so two drainers racing
 * for the same row serialize on the patch: exactly one observes `queued` and wins, the
 * other sees `printing` and is skipped by `claimNextJob`. This is the OCC lock that
 * guarantees one job → one print.
 */
export const claimNextJob_ = internalMutation({
	args: {},
	handler: async (ctx) => {
		const queued = await ctx.db
			.query("printJobs")
			.withIndex("by_status_created", (q) => q.eq("status", "queued"))
			.order("asc")
			.take(8);
		const candidate = claimNextJob(
			queued.map((j) => ({
				id: j._id as unknown as string,
				status: j.status,
				attempts: j.attempts,
				maxAttempts: j.maxAttempts,
				createdAt: j.createdAt,
				claimedAt: j.claimedAt ?? null,
			})),
		);
		if (!candidate) return null;
		const now = Date.now();
		await ctx.db.patch(candidate.id as unknown as Id<"printJobs">, {
			status: "printing",
			claimedAt: now,
			updatedAt: now,
		});
		const job = await ctx.db.get(candidate.id as unknown as Id<"printJobs">);
		return job ?? null;
	},
});

/**
 * Settle a `printing` job after the transport call: apply `nextStatus` (success → `done`,
 * failure → retry/`failed`), persist the new attempts + any error, and — only on the
 * terminal `done` — append the `printed` ledger event. A never-drained or still-queued
 * job therefore has no `printed` event, which is correct: the ledger records what was
 * actually printed, not what was merely requested.
 */
export const resolveJob = internalMutation({
	args: {
		jobId: v.id("printJobs"),
		ok: v.boolean(),
		error: v.optional(v.string()),
	},
	handler: async (ctx, { jobId, ok, error }) => {
		const job = await ctx.db.get(jobId);
		if (!job || job.status !== "printing") return;
		const { status, attempts } = nextStatus(
			{ id: jobId as unknown as string, status: job.status, attempts: job.attempts, maxAttempts: job.maxAttempts, createdAt: job.createdAt, claimedAt: job.claimedAt ?? null },
			ok,
		);
		const now = Date.now();
		await ctx.db.patch(jobId, { status, attempts, error: error ?? undefined, updatedAt: now });
		if (ok && status === "done") {
			await appendLedgerEvent(ctx, {
				orderId: job.orderId,
				action: "printed",
				summary: job.jobType === "kitchen_ticket" ? "Kitchen ticket printed" : "Receipt printed",
				payload: { jobType: job.jobType, generation: job.generation, attempts },
			});
		}
	},
});

// The Node-only drain action lives in `convex/printDrain.ts` (`"use node"`).

/**
 * The latest print job per (order, jobType) for a set of orders — the board's
 * status chip. Returns one row per (orderId, jobType) that has any job, carrying
 * the most recent job's status. The board maps these to a ticket/receipt chip;
 * an order with none reports "no print yet". Read-only, board-scoped.
 */
export const printStatus = query({
	args: { orderIds: v.array(v.id("customerOrders")) },
	handler: async (ctx, { orderIds }) => {
		const seen = new Set<string>();
		const rows: { orderId: string; jobType: string; status: string; updatedAt: number }[] = [];
		for (const orderId of orderIds) {
			for (const jobType of ["kitchen_ticket", "receipt"] as const) {
				const jobs = await ctx.db
					.query("printJobs")
					.withIndex("by_generation", (q) => q.eq("orderId", orderId).eq("jobType", jobType))
					.order("desc")
					.collect();
				// by_generation is [orderId, jobType, generation]; there is no
				// order-by-time index, so take the most-recent for this (order, type).
				const latest = jobs.toSorted((a, b) => b.updatedAt - a.updatedAt)[0];
				if (latest) {
					const key = `${orderId}:${jobType}`;
					if (!seen.has(key)) {
						seen.add(key);
						rows.push({ orderId, jobType, status: latest.status, updatedAt: latest.updatedAt });
					}
				}
			}
		}
		return rows;
	},
});

/**
 * Staff re-print (board affordance). Enqueues a FRESH generation so it is a
 * distinct, auditable job — never a silent duplicate of the last. Gated
 * KITCHEN_PLUS: re-printing a ticket is a kitchen action. The new job lands in
 * `queued` and the drain prints it on the next tick.
 */
export const reprint = mutation({
	args: {
		token: v.optional(v.string()),
		orderId: v.id("customerOrders"),
		jobType: v.union(v.literal("kitchen_ticket"), v.literal("receipt")),
	},
	handler: async (ctx, { token, orderId, jobType }) => {
		await requireRole(ctx, token, KITCHEN_PLUS);
		const order = await ctx.db.get(orderId);
		if (!order) throw new Error("Order not found");
		// Snapshot the same printable shape the enqueue mutation builds, so the
		// drainer renders the re-print identically to the original.
		const payload = jobType === "kitchen_ticket" ? kitchenPayload(order) : receiptPayload(order);
		const now = Date.now();
		return await ctx.db.insert("printJobs", {
			orderId,
			jobType,
			generation: `reprint:${now}:${orderId}:${jobType}`,
			status: "queued",
			attempts: 0,
			maxAttempts: 3,
			payload,
			error: undefined,
			claimedAt: undefined,
			createdAt: now,
			updatedAt: now,
		});
	},
});
