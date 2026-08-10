import { describe, it, expect, beforeEach } from "vitest";
import { ConvexError } from "convex/values";
import type { Slot } from "../src/lib/domain/slots";
import { createReservation } from "./reservations";
import { makeFakeDb, callMutation } from "./_test/fakeDb";

/**
 * Failure-atomicity guard for the table race (openspec task 2.2).
 *
 * The GENUINE concurrent race — two mutations interleaving inside Convex's OCC
 * — cannot run under vitest: there is no contested-row retry loop here, so a
 * fake `Promise.all` would be a "defective gate" that passes whether or not the
 * binding is actually safe. That runtime case is proven at task 2.4 (`npx convex
 * run` against a real deployment).
 *
 * What we CAN prove here, red-first, is the property that makes the race safe:
 * FAILURE-ATOMICITY. The binding mutation checks capacity AFTER bumping the
 * contended `slotCapacity` counter and BEFORE writing anything. If the slot is
 * full it throws and the transaction aborts — so the loser writes ZERO
 * reservations and ZERO orders, and no money can ever attach to a booking that
 * does not exist. We drive the REAL `createReservation._handler` with a recording
 * fake db and assert the loser left no trace. (A fake db has no rollback, so we
 * assert on insert counts, not on the counter value.)
 *
 * As a unit this is honest but narrow: it proves the guard, not the concurrency.
 * Treat it as the "the lock holds" half; 2.4 is "two threads hit the lock."
 */

const MENU_ITEM_ID = "menuItem_1";
const MENU_PRICE = 2400; // haléř / cents-ish integer the menu actually names
const TABLE_ID = "table_7";

/** A reservation request with a BOGUS client price — the handler must discard it. */
function request(slot: Slot, clientPrice: number) {
	return {
		date: slot.date,
		timeSlot: slot.time,
		partySize: 2,
		tableId: TABLE_ID,
		items: [
			{
				menuItemId: MENU_ITEM_ID,
				name: "Vepřové knedlíčky",
				quantity: 2,
				unitPrice: clientPrice, // lies; the server replaces this from the menu
			},
		],
		guestName: "Tereza Nováková",
		phone: "+420777123456",
		email: "tereza@example.com",
	};
}

describe("createReservation — failure-atomic table race (task 2.2)", () => {
	let db: ReturnType<typeof makeFakeDb>;
	let ctx: { db: typeof db };

	beforeEach(() => {
		db = makeFakeDb({
			// One menu item the handler can reprice off.
			menuItems: [{ _id: MENU_ITEM_ID, name: "Vepřové knedlíčky", price: MENU_PRICE }],
			// No slotCapacity row yet — the first booking creates it.
			// totalTables: 1 → the slot holds exactly one booking, so the second
			// guest sees a full table. This is the "last free table" case.
			siteSettings: [
				{
					_id: "settings_1",
					key: "reservation-schedule",
					value: {
						open: "11:00",
						close: "22:00",
						slotMinutes: 30,
						closedDates: [],
						capacity: { kitchen: { maxOrders: 10 }, totalTables: 1 },
					},
				},
			],
		});
		ctx = { db };
	});

	it("the last free table accepts exactly one, then refuses the next — and the refusal writes nothing", async () => {
		// totalTables: 1 → the slot holds a single booking. First in wins.
		const slot: Slot = { date: "2026-08-11", time: "18:30" };

		const first = await callMutation<
			ReturnType<typeof request>,
			{ reservationId: string; orderId: string; total: number }
		>(createReservation, ctx, request(slot, 1));
		expect(first.reservationId).toBeTruthy();
		expect(first.orderId).toBeTruthy();

		// Exactly one reservation and one order exist after the winner.
		const resInserts = db.inserts.filter((i) => i.table === "reservations");
		const orderInserts = db.inserts.filter((i) => i.table === "customerOrders");
		expect(resInserts).toHaveLength(1);
		expect(orderInserts).toHaveLength(1);

		// The loser's slot is full → throws a named refusal...
		await expect(callMutation(createReservation, ctx, request(slot, 1))).rejects.toBeInstanceOf(
			ConvexError,
		);
		await expect(callMutation(createReservation, ctx, request(slot, 1))).rejects.toMatchObject({
			data: { code: "slot_full", slot: { date: slot.date, time: slot.time } },
		});

		// ...and wrote NOTHING: still exactly one reservation, one order. No
		// payment can attach to a booking that does not exist. This is the
		// failure-atomicity that makes the race safe.
		expect(db.inserts.filter((i) => i.table === "reservations")).toHaveLength(1);
		expect(db.inserts.filter((i) => i.table === "customerOrders")).toHaveLength(1);
	});

	it("stores the MENU price, never the client-supplied one (server-authoritative money)", async () => {
		const slot: Slot = { date: "2026-08-11", time: "19:00" };
		await callMutation(createReservation, ctx, request(slot, 99999)); // absurd client price

		const order = db.inserts.find((i) => i.table === "customerOrders")!.doc;
		// The line's unitPrice is the menu's, not the client's — the binding
		// mutation is the money boundary and the client's number never lands.
		expect((order.items as [{ unitPrice: number }])[0].unitPrice).toBe(MENU_PRICE);
	});
});
