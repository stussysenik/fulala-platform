import { describe, it, expect, beforeEach } from "vitest";
import type { Slot } from "../src/lib/domain/slots";
import { createReservation, confirmReservation } from "./reservations";
import { markPaid } from "./paymentState";
import { makeFakeDb, callMutation, type Row } from "./_test/fakeDb";

/**
 * Combined reserve → pre-pay → settle happy path (openspec task 4.3).
 *
 * The guest reserves a table AND pre-orders dishes. The binding mutation
 * (`createReservation`) holds the table and seeds an active preorder whose total
 * is server-priced off the menu. The guest then pays; the verified webhook
 * settles the order (`markPaid`), which — because the order carries a
 * boundReservationId — confirms the holding in the SAME transaction. Settlement
 * and confirmation never diverge: a paid reservation is always confirmed, a
 * confirmed reservation always has a paid order. We drive the REAL handlers with
 * a recording fake db and assert the footprint, red-first.
 */
const SLOT: Slot = { date: "2026-08-11", time: "18:30" };
const TABLE_ID = "table_7";
const MENU_ITEM: Row = {
	_id: "item_1",
	name: "Kure na kari",
	price: 180,
	isAvailable: true,
	isFeatured: false,
	isSweet: false,
	isGlutenFalse: false,
	optionGroups: [],
	createdAt: 0,
	lastModifiedAt: 0,
	sortOrder: 1,
};

function table(overrides: Partial<Row> = {}): Row {
	return {
		_id: TABLE_ID,
		label: "7",
		floorId: "floor_1",
		capacity: 2,
		isActive: true,
		shape: "square",
		status: "free",
		position: { x: 0, y: 0 },
		createdAt: 0,
		updatedAt: 0,
		...overrides,
	};
}

// The args shape of the binding mutation (kept local; Convex's `mutation()`
// wrapper does not expose its arg type cleanly for `Parameters<>`).
type CreateReservationArgs = {
	date: string;
	timeSlot: string;
	partySize: number;
	tableId: string;
	items: { menuItemId: string; name: string; quantity: number; unitPrice: number }[];
	guestName: string;
	phone: string;
	email?: string;
	notes?: string;
};

describe("reserve → pre-pay → settle happy path (task 4.3)", () => {
	let db: ReturnType<typeof makeFakeDb>;
	let ctx: { db: typeof db; runMutation: (fn: unknown, args: unknown) => Promise<unknown> };

	beforeEach(() => {
		db = makeFakeDb({
			menuItems: [MENU_ITEM],
			tables: [table()],
			// No table committed for the slot yet; the hold bumps 0 → 1.
			slotCapacity: [{ _id: "cap_1", date: SLOT.date, timeSlot: SLOT.time, count: 0 }],
		});
		// markPaid settles the order and then calls the REAL confirmReservation
		// internal mutation in the same tx. Convex's internal fns are Proxies with
		// no stable identity, so we can't key a Map by them; instead the test
		// supplies its own runMutation that resolves directly to the real exported
		// handler. The seam is exercised end-to-end, not mocked.
		ctx = {
			db,
			runMutation: (_fn, args) =>
				callMutation(confirmReservation, { db }, args as { reservationId: string }) as Promise<unknown>,
		};
	});

	it("holds the table with a server-priced preorder, then settlement confirms the reservation in the same tx", async () => {
		// RED-FIRST PROOF: neutralising the status transition inside
		// confirmReservation (called by markPaid) makes the reservation stay
		// `held` and drops the `confirmed` ledger event; restoring it makes the
		// test green — the settlement→confirm seam is real.

		// 1. Guest reserves the table and pre-orders one dish. The binding
		// mutation holds the table and seeds an active preorder priced off the
		// menu (180 CZK), NOT the client's unitPrice.
		const { reservationId, orderId, total } = await callMutation<CreateReservationArgs, {
			reservationId: string;
			orderId: string;
			total: number;
		}>(createReservation, ctx, {
			date: SLOT.date,
			timeSlot: SLOT.time,
			partySize: 2,
			tableId: TABLE_ID,
			// Client lies about the price — the server must discard it.
			items: [{ menuItemId: "item_1", name: "Kure na kari", quantity: 1, unitPrice: 99999 }],
			guestName: "Tereza Nováková",
			phone: "+420777123456",
		});

		// The hold is real: reservation held, order active, server-priced.
		const heldRes = await ctx.db.get(reservationId);
		expect(heldRes?.status).toBe("held");
		const order = await ctx.db.get(orderId);
		expect(order?.orderType).toBe("preorder");
		expect(order?.boundReservationId).toBe(reservationId);
		// Server-authoritative price: stored total is the menu price, not 99999.
		expect(total).toBe(180);
		expect(order?.total).toBe(180);

		// Capacity committed: 0 → 1.
		const capBefore = await ctx.db
			.query("slotCapacity")
			.withIndex("by_slot", (q) => q.eq("date", SLOT.date).eq("timeSlot", SLOT.time))
			.unique();
		expect(capBefore?.count).toBe(1);

		// 2. Guest pays; the verified webhook settles the order. Because the
		// order is reservation-bound, markPaid confirms the holding in the same
		// transaction. Amount is minor units (haléř) — parity with Stripe.
		await callMutation(markPaid, ctx, {
			orderId,
			paymentIntentId: "pi_test_123",
			amount: 180_00,
		});

		// The reservation is now confirmed — settlement and confirmation moved
		// together. The table stays committed (capacity unchanged).
		const settledRes = await ctx.db.get(reservationId);
		expect(settledRes?.status).toBe("confirmed");
		expect(settledRes?.confirmedAt).toBeTypeOf("number");
		const capAfter = await ctx.db
			.query("slotCapacity")
			.withIndex("by_slot", (q) => q.eq("date", SLOT.date).eq("timeSlot", SLOT.time))
			.unique();
		expect(capAfter?.count).toBe(1);

		// The order is paid (card tender), with a single settlement row.
		const paidOrder = await ctx.db.get(orderId);
		expect(paidOrder?.paymentMethod).toBe("card");
		expect(paidOrder?.paidAt).toBeTypeOf("number");
		const payments = db.inserts.filter((i) => i.table === "orderPayments");
		expect(payments).toHaveLength(1);
		expect(payments[0].doc).toMatchObject({ tender: "stripe", reference: "pi_test_123" });

		// The ledger tells the story in order: reserved → paid → confirmed.
		const ledger = db.inserts
			.filter((i) => i.table === "orderLedger")
			.map((i) => (i.doc as unknown as { action: string }).action);
		expect(ledger).toEqual(["reserved", "paid", "confirmed"]);
	});

	it("settlement is idempotent — a replayed webhook does not double-pay or re-confirm", async () => {
		const { reservationId, orderId, total } = await callMutation<CreateReservationArgs, {
			reservationId: string;
			orderId: string;
			total: number;
		}>(createReservation, ctx, {
			date: SLOT.date,
			timeSlot: SLOT.time,
			partySize: 2,
			tableId: TABLE_ID,
			items: [{ menuItemId: "item_1", name: "Kure na kari", quantity: 1, unitPrice: 180 }],
			guestName: "Tereza Nováková",
			phone: "+420777123456",
		});

		// First settlement.
		await callMutation(markPaid, ctx, { orderId, paymentIntentId: "pi_test_123", amount: total * 100 });
		const firstPayments = db.inserts.filter((i) => i.table === "orderPayments").length;
		const firstLedger = db.inserts.filter((i) => i.table === "orderLedger").length;

		// Replayed webhook (same intent) — must be a no-op.
		await callMutation(markPaid, ctx, { orderId, paymentIntentId: "pi_test_123", amount: total * 100 });
		expect(db.inserts.filter((i) => i.table === "orderPayments").length).toBe(firstPayments);
		expect(db.inserts.filter((i) => i.table === "orderLedger").length).toBe(firstLedger);

		const res = await ctx.db.get(reservationId);
		expect(res?.status).toBe("confirmed");
	});
});
