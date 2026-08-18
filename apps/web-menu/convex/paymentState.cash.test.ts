import { describe, it, expect, beforeEach } from "vitest";
import type { Slot } from "../src/lib/domain/slots";
import { createReservation } from "./reservations";
import { markCashPaid } from "./paymentState";
import { enqueuePrintJob } from "./print";
import { makeFakeDb, callMutation, type Row } from "./_test/fakeDb";

/**
 * Pay-at-counter seam — the cash tender (CANON §"three tenders"). A manager
 * marks an order paid with no PaymentIntent; the amount is the stored order
 * total (server-derived, never client-named). Mirrors the Stripe + Qerko
 * settlement tests: a paid order gets one settlement row, a `paid` ledger event,
 * and a receipt print job enqueued — and the whole thing is idempotent. This
 * is the one tender a guest never triggers themselves; it runs through a
 * manager-gated mutation, so the test gates on role too.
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

const MANAGER: Row = {
	_id: "u_manager",
	email: "manager@fulala.test",
	passwordHash: "x",
	name: "Manager",
	role: "manager",
	isActive: true,
	createdAt: 1,
	updatedAt: 1,
};

function session(userId: string, token: string): Row {
	return { _id: `s_${token}`, userId, token, expiresAt: Date.now() + 1_000_000 };
}

function table(overrides: Partial<Row> = {}): Row {
	return {
		_id: TABLE_ID,
		label: "7",
		floorId: "floor_1",
		capacity: 2,
		isActive: true,
		shape: "square",
		status: "available",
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

type FakeDb = ReturnType<typeof makeFakeDb>;

describe("pay-at-counter (cash) settlement", () => {
	let db: FakeDb;
	let ctx: { db: FakeDb };

	beforeEach(() => {
		db = makeFakeDb({
			adminUsers: [MANAGER],
			adminSessions: [session(MANAGER._id, "mgr")],
			menuItems: [MENU_ITEM],
			tables: [table()],
			slotCapacity: [{ _id: "cap_1", date: SLOT.date, timeSlot: SLOT.time, count: 0 }],
		});
		// markCashPaid enqueues a receipt print job via ctx.runMutation. The fake
		// db resolves internal fn references by identity (which api.* references
		// aren't), so we supply our own runner that dispatches to the real
		// enqueuePrintJob handler — the outbound receipt path is exercised for
		// real, not mocked.
		ctx = {
			db,
			runMutation: (_fn, args) =>
				callMutation(
					enqueuePrintJob,
					{ db },
					args as { orderId: string; jobType: string; generation: string },
				) as Promise<unknown>,
		};
	});

	it("settles an order as cash with a server-derived amount and records a payment row", async () => {
		const { reservationId, orderId, total } = await callMutation<CreateReservationArgs, {
			reservationId: string;
			orderId: string;
			total: number;
		}>(createReservation, ctx, {
			date: SLOT.date,
			timeSlot: SLOT.time,
			partySize: 2,
			tableId: TABLE_ID,
			items: [{ menuItemId: "item_1", name: "Kure na kari", quantity: 1, unitPrice: 99999 }],
			guestName: "Tereza Nováková",
			phone: "+420777123456",
		});
		expect(total).toBe(180);

		await callMutation(markCashPaid, ctx, { token: "mgr", orderId });

		// The order is paid (cash), server-priced in minor units.
		const paidOrder = await db.get(orderId);
		expect(paidOrder?.paymentMethod).toBe("cash");
		expect(paidOrder?.amountPaid).toBe(180_00); // minor units, parity with card
		expect(paidOrder?.paidAt).toBeTypeOf("number");

		// One settlement row, tender "cash", orderId as idempotency key.
		const payments = db.inserts.filter((i) => i.table === "orderPayments");
		expect(payments).toHaveLength(1);
		expect(payments[0].doc).toMatchObject({
			tender: "cash",
			amount: 180_00,
			reference: `cash:${orderId}`,
			actor: "counter",
		});

		// The ledger tells the story: reserved → paid.
		const ledger = db.inserts
			.filter((i) => i.table === "orderLedger")
			.map((i) => (i.doc as unknown as { action: string }).action);
		expect(ledger).toEqual(["reserved", "paid"]);

		// A receipt print job is enqueued (generation mirrors the payment row).
		const jobs = db.inserts.filter((i) => i.table === "printJobs");
		expect(jobs).toHaveLength(1);
		expect(jobs[0].doc).toMatchObject({ jobType: "receipt" });
		expect((jobs[0].doc as { generation: string }).generation).toBe(`rc:cash:${orderId}`);

		// Cash payment does NOT confirm a reservation (only prepay tenders do —
		// cash is pay-at-counter, the guest is already seated). The reservation
		// stays `held` until staff seat the party.
		const res = await db.get(reservationId);
		expect(res?.status).toBe("held");
	});

	it("cash settlement is idempotent — a double-tap on the till does not double-pay", async () => {
		const { orderId, total } = await callMutation<CreateReservationArgs, {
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

		await callMutation(markCashPaid, ctx, { token: "mgr", orderId });
		const firstPayments = db.inserts.filter((i) => i.table === "orderPayments").length;
		const firstJobs = db.inserts.filter((i) => i.table === "printJobs").length;

		// Second tap — must be a no-op.
		await callMutation(markCashPaid, ctx, { token: "mgr", orderId });
		expect(db.inserts.filter((i) => i.table === "orderPayments").length).toBe(firstPayments);
		expect(db.inserts.filter((i) => i.table === "printJobs").length).toBe(firstJobs);
	});

	it("markCashPaid requires manager role — a waiter cannot settle cash", async () => {
		const waiter: Row = {
			_id: "u_waiter",
			email: "waiter@fulala.test",
			passwordHash: "x",
			name: "Waiter",
			role: "waiter",
			isActive: true,
			createdAt: 1,
			updatedAt: 1,
		};
		db = makeFakeDb({
			adminUsers: [MANAGER, waiter],
			adminSessions: [session(MANAGER._id, "mgr"), session(waiter._id, "wtr")],
			menuItems: [MENU_ITEM],
			tables: [table()],
			slotCapacity: [{ _id: "cap_1", date: SLOT.date, timeSlot: SLOT.time, count: 0 }],
		});
		ctx = { db };

		const { orderId } = await callMutation<CreateReservationArgs, {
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

		await expect(callMutation(markCashPaid, ctx, { token: "wtr", orderId })).rejects.toThrow(
			/Forbidden|manager/,
		);

		// The order is still unpaid — the waiter's attempt wrote nothing.
		const order = await db.get(orderId);
		expect(order?.paymentMethod).toBeUndefined();
		expect(db.inserts.filter((i) => i.table === "orderPayments")).toHaveLength(0);
	});
});
