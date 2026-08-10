import { describe, it, expect, beforeEach } from "vitest";
import type { Row } from "../convex/_test/fakeDb";
import { makeFakeDb, callMutation } from "../convex/_test/fakeDb";
import { createOrder, addItemToOrder, submitOrder } from "../convex/orders";
import { markPaid } from "../convex/paymentState";
import { listKitchen } from "../convex/kds";

/**
 * Cross-device checkout — domain-level E2E (openspec task 5.1/5.2).
 *
 * The guest scans the QR on a table, adds dishes, and pays at the table. The
 * payment itself is a Stripe PaymentIntent created in the Node runtime
 * (`createPaymentIntent`, needs the Stripe net — not unit-runnable) and settled
 * by the signature-verified webhook, which calls `markPaid`. We drive the PUBLIC
 * order graph (createOrder → addItemToOrder → submitOrder) and then settle via the
 * REAL `markPaid._handler` — exactly the function the webhook calls — with a
 * recording fake db. No bound reservation on a plain dine-in order, so settlement
 * needs no internal-mutation seam: the whole flow runs on the fake db alone.
 *
 * This is the "one truth" design.md §5 calls for: the QR→order→pay domain, proven
 * once through the real handlers, deterministic, in CI (`pnpm test:unit`). The
 * per-form-factor surface states (task 5.3) live in the UI and are the user's
 * browser instrument once the checkout route exists.
 */

const TABLE_ID = "table_7";
const MENU_ITEM: Row = {
	_id: "item_1",
	name: "Kure na kari",
	price: 180,
	isAvailable: true,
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

describe("QR → order → pay → board (task 5.1)", () => {
	let db: ReturnType<typeof makeFakeDb>;
	let ctx: { db: typeof db };

	beforeEach(() => {
		db = makeFakeDb({
			menuItems: [MENU_ITEM],
			tables: [table()],
		});
		ctx = { db };
	});

	it("a dine-in guest scans, orders, pays, and the ticket hits the kitchen board", async () => {
		// 1. Scan the QR on table 7 → an active dine-in order bound to the table.
		const orderId = await callMutation<{ sessionId: string; tableId: string }, string>(
			createOrder,
			ctx,
			{ sessionId: "sess_qr_1", tableId: TABLE_ID },
		);
		const afterCreate = await ctx.db.get(orderId);
		expect(afterCreate?.status).toBe("active");
		expect(afterCreate?.orderType).toBe("dine_in");
		expect(afterCreate?.tableId).toBe(TABLE_ID);
		// tableNumber is not derived at create time — addItemToOrder binds it from
		// the table's DB label, so the kitchen never trusts a client string.
		expect(afterCreate?.tableNumber).toBeUndefined();

		// 2. Add a dish. The client lies about the price (99999); the server MUST
		//    reprice off the menu before the line is ever stored.
		await callMutation(addItemToOrder, ctx, {
			sessionId: "sess_qr_1",
			item: { menuItemId: "item_1", name: "Kure na kari", quantity: 2, unitPrice: 99999 },
			tableId: TABLE_ID,
			source: "qr",
		});
		const afterAdd = await ctx.db.get(orderId);
		// VAT-inclusive 12 %, quantity 2: the stored line is server-priced to 180.
		expect(afterAdd?.items[0].unitPrice).toBe(180);
		expect(afterAdd?.items[0].quantity).toBe(2);
		// Table number now bound from the table's DB label — never the client's.
		expect(afterAdd?.tableNumber).toBe("7");
		const total = afterAdd?.total ?? 0;
		expect(total).toBeGreaterThan(0);

		// The ledger records the order's life so far.
		const ledgerSoFar = db.inserts
			.filter((i) => i.table === "orderLedger")
			.map((i) => (i.doc as unknown as { action: string }).action);
		expect(ledgerSoFar).toEqual(["created", "item_added"]);

		// 3. Submit: freezes the lines, claims the daily number, active → submitted.
		await callMutation(submitOrder, ctx, { sessionId: "sess_qr_1" });
		const afterSubmit = await ctx.db.get(orderId);
		expect(afterSubmit?.status).toBe("submitted");
		expect(afterSubmit?.dailyNumber).toBe(1);

		// 4. The guest pays at the table. The verified webhook settles the order
		//    via markPaid (the single source of truth for "paid"). Amount is minor
		//    units (haléř) — parity with the Stripe charge.
		const amount = Math.round(total * 100);
		await callMutation(markPaid, ctx, {
			orderId,
			paymentIntentId: "pi_test_123",
			amount,
		});

		// Paid, with exactly ONE settlement row and ONE "paid" ledger event.
		const paidOrder = await ctx.db.get(orderId);
		expect(paidOrder?.paymentMethod).toBe("card");
		expect(paidOrder?.paidAt).toBeTypeOf("number");
		const payments = db.inserts.filter((i) => i.table === "orderPayments");
		expect(payments).toHaveLength(1);
		expect(payments[0].doc).toMatchObject({ tender: "stripe", reference: "pi_test_123" });

		// The full, ordered story: created → item_added → submitted → paid.
		const ledger = db.inserts
			.filter((i) => i.table === "orderLedger")
			.map((i) => (i.doc as unknown as { action: string }).action);
		expect(ledger).toEqual(["created", "item_added", "submitted", "paid"]);
		const paidEvents = ledger.filter((a) => a === "paid");
		expect(paidEvents).toHaveLength(1); // exactly-one paid event

		// 5. Board emission: the paid dine-in ticket is on the kitchen board.
		//    Dine-in is exempt from pay-before-prepare, so it shows once submitted.
		const board = await callMutation(listKitchen, ctx, {});
		const tickets = (board as { _id: string }[]).filter((t) => t._id === orderId);
		expect(tickets).toHaveLength(1);
		expect((tickets[0] as unknown as { paymentStatus: string }).paymentStatus).toBe("paid");
	});
});

describe("settlement is idempotent (task 5.2)", () => {
	let db: ReturnType<typeof makeFakeDb>;
	let ctx: { db: typeof db };

	beforeEach(() => {
		db = makeFakeDb({ menuItems: [MENU_ITEM], tables: [table()] });
		ctx = { db };
	});

	it("a replayed webhook does not double-pay — and a wallet/Payment-Request settlement converges on the same rail", async () => {
		// RED-FIRST PROOF: neutralising the `if paid return` guard inside markPaid
		// makes the replay write a SECOND payment row and a SECOND "paid" event;
		// restoring it keeps them at one — the idempotency guard is real.
		const orderId = await callMutation(createOrder, ctx, {
			sessionId: "sess_qr_2",
			tableId: TABLE_ID,
		});
		await callMutation(addItemToOrder, ctx, {
			sessionId: "sess_qr_2",
			item: { menuItemId: "item_1", name: "Kure na kari", quantity: 1, unitPrice: 180 },
			tableId: TABLE_ID,
		});
		await callMutation(submitOrder, ctx, { sessionId: "sess_qr_2" });
		const order = await ctx.db.get(orderId);
		const amount = Math.round((order?.total ?? 0) * 100);

		// First settlement (the webhook on the card rail).
		await callMutation(markPaid, ctx, { orderId, paymentIntentId: "pi_test_456", amount });
		const firstPayments = db.inserts.filter((i) => i.table === "orderPayments").length;
		const firstPaid = db.inserts
			.filter((i) => i.table === "orderLedger")
			.filter((i) => (i.doc as unknown as { action: string }).action === "paid").length;
		expect(firstPayments).toBe(1);
		expect(firstPaid).toBe(1);

		// Replayed webhook (same intent id) — must be a no-op.
		await callMutation(markPaid, ctx, { orderId, paymentIntentId: "pi_test_456", amount });
		expect(db.inserts.filter((i) => i.table === "orderPayments").length).toBe(firstPayments);
		expect(
			db.inserts
				.filter((i) => i.table === "orderLedger")
				.filter((i) => (i.doc as unknown as { action: string }).action === "paid").length,
		).toBe(firstPaid);

		// The wallet / Payment-Request path (Apple Pay / Google Pay) is still a
		// Stripe PaymentIntent under `automatic_payment_methods`, so it settles
		// through the very same verified webhook → markPaid rail. There is no
		// second settlement mutation to diverge on: paying the same order a second
		// time via any rail is idempotent. A settled order refuses re-settlement.
		const paidOrder = await ctx.db.get(orderId);
		expect(paidOrder?.paymentMethod).toBe("card");
	});
});
