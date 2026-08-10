import { describe, it, expect, beforeEach } from "vitest";
import type { Slot } from "../src/lib/domain/slots";
import { createReservation, confirmReservation } from "./reservations";
import { markQerkoPaid } from "./paymentState";
import { makeFakeDb, callMutation, type Row } from "./_test/fakeDb";

/**
 * Qerko settlement seam (openspec task 4.2). The guest reserves a table and
 * pre-orders, then pays in the Qerko app; the verified callback settles the
 * order via `markQerkoPaid`, which — because the order carries a
 * boundReservationId — confirms the holding in the SAME transaction. We drive
 * the REAL `markQerkoPaid._handler` with a recording fake db and assert the
 * footprint, red-first. Mirrors the Stripe settle test (reservations.settle)
 * on the Qerko rail.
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

describe("reserve → Qerko pay → settle happy path (task 4.2)", () => {
	let db: ReturnType<typeof makeFakeDb>;
	let ctx: { db: typeof db; runMutation: (fn: unknown, args: unknown) => Promise<unknown> };

	beforeEach(() => {
		db = makeFakeDb({
			menuItems: [MENU_ITEM],
			tables: [table()],
			slotCapacity: [{ _id: "cap_1", date: SLOT.date, timeSlot: SLOT.time, count: 0 }],
		});
		// markQerkoPaid settles the order and then calls the REAL
		// confirmReservation internal mutation in the same tx. Convex's internal
		// fns are Proxies with no stable identity, so we can't key a Map by them;
		// the test supplies its own runMutation that resolves directly to the
		// real exported handler. The seam is exercised end-to-end, not mocked.
		ctx = {
			db,
			runMutation: (_fn, args) =>
				callMutation(confirmReservation, { db }, args as { reservationId: string }) as Promise<unknown>,
		};
	});

	it("settles a reservation-bound order via Qerko and confirms the holding in the same tx", async () => {
		// RED-FIRST PROOF: neutralising the status transition inside
		// confirmReservation (called by markQerkoPaid) makes the reservation stay
		// `held`; restoring it makes the test green — the settlement→confirm seam
		// is real on the Qerko rail too.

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

		expect(total).toBe(180);
		const heldRes = await ctx.db.get(reservationId);
		expect(heldRes?.status).toBe("held");

		// The Qerko callback settles the order. Amount is server-derived (minor
		// units); the tip is folded into the payment record, not the order total.
		await callMutation(markQerkoPaid, ctx, {
			orderId,
			reference: `qerko_stub_${orderId}`,
			tip: 20_00,
		});

		// Confirmed in the same tx — settlement and confirmation never diverge.
		const settledRes = await ctx.db.get(reservationId);
		expect(settledRes?.status).toBe("confirmed");
		expect(settledRes?.confirmedAt).toBeTypeOf("number");

		// The order is paid via Qerko, server-priced.
		const paidOrder = await ctx.db.get(orderId);
		expect(paidOrder?.paymentMethod).toBe("qerko");
		expect(paidOrder?.paidAt).toBeTypeOf("number");

		// One settlement row for the bill, one for the tip — tender "qerko".
		const payments = db.inserts.filter((i) => i.table === "orderPayments");
		expect(payments).toHaveLength(2);
		expect(payments[0].doc).toMatchObject({ tender: "qerko", reference: `qerko_stub_${orderId}` });
		expect(payments[1].doc).toMatchObject({ tender: "qerko", reference: `qerko_stub_${orderId}:tip` });

		// The ledger tells the story: reserved → paid → confirmed. Settlement
		// writes "paid"; the same-tx confirmReservation then appends "confirmed".
		const ledger = db.inserts
			.filter((i) => i.table === "orderLedger")
			.map((i) => (i.doc as unknown as { action: string }).action);
		expect(ledger).toEqual(["reserved", "paid", "confirmed"]);

		// Capacity stays committed (the table is confirmed, not released).
		const cap = await ctx.db
			.query("slotCapacity")
			.withIndex("by_slot", (q) => q.eq("date", SLOT.date).eq("timeSlot", SLOT.time))
			.unique();
		expect(cap?.count).toBe(1);
	});

	it("Qerko settlement is idempotent — a replayed callback does not double-pay or re-confirm", async () => {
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
		expect(total).toBe(180);

		const reference = `qerko_stub_${orderId}`;
		await callMutation(markQerkoPaid, ctx, { orderId, reference, tip: 10_00 });
		const firstPayments = db.inserts.filter((i) => i.table === "orderPayments").length;
		const firstLedger = db.inserts.filter((i) => i.table === "orderLedger").length;

		// Replayed callback (same reference) — must be a no-op.
		await callMutation(markQerkoPaid, ctx, { orderId, reference, tip: 10_00 });
		expect(db.inserts.filter((i) => i.table === "orderPayments").length).toBe(firstPayments);
		expect(db.inserts.filter((i) => i.table === "orderLedger").length).toBe(firstLedger);

		const res = await ctx.db.get(reservationId);
		expect(res?.status).toBe("confirmed");
	});
});
