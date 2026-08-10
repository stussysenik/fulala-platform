import { describe, it, expect, beforeEach } from "vitest";
import { taxReport } from "./tax";
import { makeFakeDb, callMutation, type Row } from "./_test/fakeDb";
import type { TaxReport } from "../src/lib/domain/tax/report";

/**
 * Tax accounting query (openspec tax-accounting). Drives the REAL `taxReport`
 * handler under a recording fake db — real range validation, real
 * cancel-exclusion, real refund isolation — so the report rules are proven
 * against the production handler, not a mock.
 */

function order(o: Partial<Row> & { _id: string }): Row {
	return {
		sessionId: "s",
		status: "completed",
		items: [],
		subtotal: 1000,
		tax: 120,
		total: 1120,
		orderType: "dine_in",
		paymentMethod: "card",
		dueAt: 0,
		createdAt: 1_700_000_000_000,
		paidAt: 1_700_000_000_000,
		refundedAt: null,
		dayKey: "2026-08-01",
		...o,
	};
}

function pay(p: Partial<Row> & { _id: string }): Row {
	return { tender: "stripe", amount: 1120, reference: "r", actor: "webhook", at: 1_700_000_000_000, ...p };
}

describe("taxReport query", () => {
	let db: ReturnType<typeof makeFakeDb>;
	let ctx: { db: ReturnType<typeof makeFakeDb> };

	beforeEach(() => {
		db = makeFakeDb({ customerOrders: [], orderPayments: [] });
		ctx = { db };
	});

	it("includes settled orders within the period", async () => {
		db = makeFakeDb({
			customerOrders: [
				order({ _id: "o1", dayKey: "2026-08-01", total: 1120, tax: 120, subtotal: 1000 }),
				order({ _id: "o2", dayKey: "2026-08-02", total: 500, tax: 53, subtotal: 447 }),
			],
			orderPayments: [
				pay({ _id: "p1", orderId: "o1", amount: 1120 }),
				pay({ _id: "p2", orderId: "o2", amount: 500 }),
			],
		});
		ctx = { db };
		const r = await callMutation<{ from: string; to: string }, TaxReport>(taxReport, ctx, {
			from: "2026-08-01",
			to: "2026-08-02",
		});
		expect(r.totals.orderCount).toBe(2);
		expect(r.totals.gross).toBe(1620);
	});

	it("excludes cancelled orders", async () => {
		db = makeFakeDb({
			customerOrders: [
				order({ _id: "o1", status: "completed", total: 1000, tax: 107, subtotal: 893 }),
				order({ _id: "o2", status: "cancelled", total: 500, tax: 53, subtotal: 447 }),
			],
			orderPayments: [pay({ _id: "p1", orderId: "o1", amount: 1000 }), pay({ _id: "p2", orderId: "o2", amount: 500 })],
		});
		ctx = { db };
		const r = await callMutation<{ from: string; to: string }, TaxReport>(taxReport, ctx, {
			from: "2026-08-01",
			to: "2026-08-01",
		});
		expect(r.totals.gross).toBe(1000);
		expect(r.totals.orderCount).toBe(1);
	});

	it("isolates refunded orders into the refunds bucket", async () => {
		db = makeFakeDb({
			customerOrders: [
				order({ _id: "o1", total: 1120, tax: 120, subtotal: 1000 }),
				order({ _id: "o2", total: 1120, tax: 120, subtotal: 1000, refundedAt: 1_700_000_001_000 }),
			],
			orderPayments: [
				pay({ _id: "p1", orderId: "o1", amount: 1120 }),
				pay({ _id: "p2", orderId: "o2", amount: 1120 }),
			],
		});
		ctx = { db };
		const r = await callMutation<{ from: string; to: string }, TaxReport>(taxReport, ctx, {
			from: "2026-08-01",
			to: "2026-08-01",
		});
		expect(r.totals.gross).toBe(1120);
		expect(r.refunds.gross).toBe(1120);
		expect(r.refunds.count).toBe(1);
	});

	it("rejects an invalid range (from > to) before reading", async () => {
		await expect(
			callMutation<{ from: string; to: string }, TaxReport>(taxReport, ctx, {
				from: "2026-08-10",
				to: "2026-08-01",
			}),
		).rejects.toThrow(/must not be after/);
	});
});
