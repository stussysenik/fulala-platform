import { describe, it, expect, beforeEach } from "vitest";
import type { Slot } from "../src/lib/domain/slots";
import { releaseExpiredReservations, releaseHeldReservation } from "./reservations";
import { makeFakeDb, callMutation, type Row } from "./_test/fakeDb";

/**
 * Held-TTL sweep + payment-failure release (openspec tasks 2.3 and 4.3).
 *
 * The CRON itself — `crons.interval` firing on a wall clock — cannot run under
 * vitest. What we prove here, red-first, is the rule the cron invokes
 * (releaseExpiredReservations) and the payment-failure path
 * (releaseHeldReservation): each cancels exactly a `held` reservation, returns
 * its table slot, and appends a `reservation_released` ledger event. A
 * `confirmed` booking is NEVER reaped — isHeldExpired is `held`-only by
 * construction — so a paid guest's table is safe from the sweeper. We drive the
 * REAL `._handler` with a recording fake db and assert the sweep's footprint.
 */

const SLOT: Slot = { date: "2026-08-11", time: "18:30" };
const TABLE_ID = "table_7";

function heldReservation(overrides: {
	_id: string;
	heldAt: number;
	boundOrderId?: string;
	status?: "held" | "confirmed";
}): Row {
	return {
		_id: overrides._id,
		tableId: TABLE_ID,
		guestName: "Tereza Nováková",
		phone: "+420777123456",
		email: "tereza@example.com",
		partySize: 2,
		date: SLOT.date,
		timeSlot: SLOT.time,
		status: overrides.status ?? "held",
		createdAt: overrides.heldAt,
		updatedAt: overrides.heldAt,
		heldAt: overrides.heldAt,
		boundOrderId: overrides.boundOrderId,
	};
}

describe("releaseExpiredReservations — held-TTL sweep (task 2.3)", () => {
	// The handler compares heldAt against the REAL wall clock (Date.now()),
	// so seed relative to it: one hold 16 minutes ago (expired), one placed a
	// minute ago (still fresh). Confirmed row reuses the old timestamp.
	const EXPIRED_AT = Date.now() - 15 * 60 * 1000 - 60_000;
	const FRESH_AT = Date.now() - 60_000;

	let db: ReturnType<typeof makeFakeDb>;
	let ctx: { db: typeof db };

	beforeEach(() => {
		db = makeFakeDb({
			reservations: [
				// The target: held long enough to expire.
				heldReservation({ _id: "res_expired", heldAt: EXPIRED_AT, boundOrderId: "order_1" }),
				// Still inside its window → must NOT be released.
				heldReservation({ _id: "res_fresh", heldAt: FRESH_AT, boundOrderId: "order_2" }),
				// Already paid/confirmed → must NEVER be reaped, even though its
				// heldAt (status transition timestamp) is ancient.
				heldReservation({
					_id: "res_confirmed",
					heldAt: EXPIRED_AT,
					status: "confirmed",
					boundOrderId: "order_3",
				}),
			],
			// Three tables committed for the slot; the sweep should return one.
			slotCapacity: [{ _id: "cap_1", date: SLOT.date, timeSlot: SLOT.time, count: 3 }],
			// The bound orders the ledger events will reference.
			customerOrders: [
				{ _id: "order_1", orderType: "preorder", status: "active" },
				{ _id: "order_2", orderType: "preorder", status: "active" },
				{ _id: "order_3", orderType: "preorder", status: "active" },
			],
		});
		ctx = { db };
	});

	it("cancels only the expired hold, returns its slot, and releases the bound order", async () => {
		const result = await callMutation<Record<string, unknown>, { released: number }>(
			releaseExpiredReservations,
			ctx,
			{},
		);
		expect(result.released).toBe(1);

		// Exactly one reservation was patched to cancelled — the expired one.
		// (The sweep also patches the ledgerHead singleton as it appends the
		// release event; filter to reservation rows, which carry status.)
		const resPatches = db.patches.filter((p) => p.updates && "status" in p.updates);
		expect(resPatches).toHaveLength(1);
		expect(resPatches[0].id).toBe("res_expired");
		expect(resPatches[0].updates).toMatchObject({ status: "cancelled" });

		// The fresh hold and the confirmed booking were untouched.
		const fresh = await ctx.db.get("res_fresh");
		expect(fresh?.status).toBe("held");
		const confirmed = await ctx.db.get("res_confirmed");
		expect(confirmed?.status).toBe("confirmed");

		// Capacity returned: 3 → 2 (one table given back, not zeroed).
		const cap = await ctx.db
			.query("slotCapacity")
			.withIndex("by_slot", (q) => q.eq("date", SLOT.date).eq("timeSlot", SLOT.time))
			.unique();
		expect(cap?.count).toBe(2);

		// A single `reservation_released` ledger event names the expired slot.
		const ledgerEvents = db.inserts.filter((i) => i.table === "orderLedger");
		expect(ledgerEvents).toHaveLength(1);
		expect(ledgerEvents[0].doc).toMatchObject({ action: "reservation_released" });
	});

	it("is a quiet no-op when nothing has expired", async () => {
		// Replace the expired reservation with another fresh one.
		db = makeFakeDb({
			reservations: [heldReservation({ _id: "res_fresh", heldAt: FRESH_AT, boundOrderId: "order_2" })],
			slotCapacity: [{ _id: "cap_1", date: SLOT.date, timeSlot: SLOT.time, count: 1 }],
			customerOrders: [{ _id: "order_2", orderType: "preorder", status: "active" }],
		});
		ctx = { db };

		const result = await callMutation<Record<string, unknown>, { released: number }>(
			releaseExpiredReservations,
			ctx,
			{},
		);
		expect(result.released).toBe(0);
		expect(db.patches).toHaveLength(0);
		expect(db.inserts.filter((i) => i.table === "orderLedger")).toHaveLength(0);
	});
});

describe("releaseHeldReservation — payment-failure release (task 4.3)", () => {
	let db: ReturnType<typeof makeFakeDb>;
	let ctx: { db: typeof db };

	beforeEach(() => {
		db = makeFakeDb({
			reservations: [
				// The one whose payment failed → must be released.
				heldReservation({ _id: "res_held", heldAt: Date.now(), boundOrderId: "order_1" }),
				// A neighbour's hold → must NOT be touched.
				heldReservation({ _id: "res_other", heldAt: Date.now(), boundOrderId: "order_2" }),
			],
			// Both tables committed for the slot; releasing one returns it to 1.
			slotCapacity: [{ _id: "cap_1", date: SLOT.date, timeSlot: SLOT.time, count: 2 }],
			customerOrders: [
				{ _id: "order_1", orderType: "preorder", status: "active" },
				{ _id: "order_2", orderType: "preorder", status: "active" },
			],
		});
		ctx = { db };
	});

	it("cancels the held reservation, returns its slot, and appends a release event", async () => {
		// RED-FIRST PROOF: neutralising the status transition makes the test go
		// red (the row stays held, capacity stays 2, no ledger event). Restoring
		// it makes the test green — the release is real.
		await callMutation(releaseHeldReservation, ctx, { reservationId: "res_held" });

		// The target is cancelled; the neighbour is untouched.
		const target = await ctx.db.get("res_held");
		expect(target?.status).toBe("cancelled");
		const other = await ctx.db.get("res_other");
		expect(other?.status).toBe("held");

		// Capacity returned: 2 → 1.
		const cap = await ctx.db
			.query("slotCapacity")
			.withIndex("by_slot", (q) => q.eq("date", SLOT.date).eq("timeSlot", SLOT.time))
			.unique();
		expect(cap?.count).toBe(1);

		// Exactly one release event, naming the failed reservation.
		const ledgerEvents = db.inserts.filter((i) => i.table === "orderLedger");
		expect(ledgerEvents).toHaveLength(1);
		expect(ledgerEvents[0].doc).toMatchObject({
			action: "reservation_released",
			payload: { reservationId: "res_held", reason: "payment_failed" },
		});
	});

	it("is idempotent — a second call on an already-cancelled row is a no-op", async () => {
		await callMutation(releaseHeldReservation, ctx, { reservationId: "res_held" });
		const firstPatchCount = db.patches.length;
		const firstLedgerCount = db.inserts.filter((i) => i.table === "orderLedger").length;

		// Calling again must not patch again or append another event.
		await callMutation(releaseHeldReservation, ctx, { reservationId: "res_held" });
		expect(db.patches.length).toBe(firstPatchCount);
		expect(db.inserts.filter((i) => i.table === "orderLedger").length).toBe(firstLedgerCount);
	});

	it("never reaps a confirmed reservation — a paid guest's table is safe", async () => {
		// Promote the target to confirmed first.
		db = makeFakeDb({
			reservations: [
				heldReservation({ _id: "res_confirmed", heldAt: Date.now(), status: "confirmed", boundOrderId: "order_1" }),
			],
			slotCapacity: [{ _id: "cap_1", date: SLOT.date, timeSlot: SLOT.time, count: 1 }],
			customerOrders: [{ _id: "order_1", orderType: "preorder", status: "active" }],
		});
		ctx = { db };

		await callMutation(releaseHeldReservation, ctx, { reservationId: "res_confirmed" });

		const target = await ctx.db.get("res_confirmed");
		expect(target?.status).toBe("confirmed"); // untouched
		const cap = await ctx.db
			.query("slotCapacity")
			.withIndex("by_slot", (q) => q.eq("date", SLOT.date).eq("timeSlot", SLOT.time))
			.unique();
		expect(cap?.count).toBe(1); // capacity untouched
		expect(db.inserts.filter((i) => i.table === "orderLedger")).toHaveLength(0);
	});
});
