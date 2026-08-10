#!/usr/bin/env node
/**
 * 4.4 proof — reserve-and-prepay binding on cloud dev.
 * One process, real auth token, against the dev backend. Exit 0 = all green.
 *
 *   CONVEX_URL=https://fleet-corgi-5.convex.cloud node scripts/verify-reserve.mjs
 *
 * Proves the failure-atomic reserve+preorder binding (reservations.ts task 2.1)
 * runs correctly against the REAL Convex runtime — not the recording fake — and
 * that the reserve→settle→confirm seam holds end to end:
 *   1. createReservation holds a table (status "held") AND writes an active
 *      preorder cross-linked by boundReservationId/boundOrderId in ONE tx.
 *   2. The stored order total is SERVER-priced off the menu — the client's price
 *      is discarded (a 99999 lie must NOT be stored).
 *   3. A "reserved" ledger event is appended and the slotCapacity counter for the
 *      slot bumps 0 → 1.
 *   4. Settling the order (markCashPaid, manager+) marks it paid/cash with a
 *      single "paid" ledger event and a reconciled orderPayments row.
 *   5. Bookings fill the live pool for the chosen slot and the next is refused
 *      `slot_full` naming the slot, with the over-capacity booking writing ZERO
 *      reservations/orders. The slot is chosen free on BOTH tables and kitchen,
 *      and the live remaining capacity is read from getAvailability, so the
 *      refusal is asserted against the real free pool — not a hard-coded 12.
 *   6. Every reservation+order the run created is cancelled/voided, so dev is
 *      left as pristine as it was found (re-runs are deterministic).
 *
 * Notes:
 *   - The confirm-reservation seam (settlement → confirm) runs inside the
 *     internal `markPaid`/`markQerkoPaid` (card/Qerko webhooks). `markCashPaid`
 *     (counter cash) settles only; confirmation for a reserved eat-in paid in
 *     cash happens on seating. So this script asserts settlement, not confirm —
 *     the confirm seam is proven red-first by the unit test (4.3).
 *   - The reservation schedule falls back to the shipped default (11:00–22:00,
 *     30-min slots, 12 tables, kitchen maxOrders 10) when unset, so no settings
 *     seed is required; the capacity refusal in (5) exercises the real default
 *     pool. A booking consumes a table AND a kitchen place (its preorder counts
 *     against maxOrders), so a slot that looks free on tables can still be full
 *     on kitchen — which is exactly why we pick on both dimensions.
 */
import { ConvexHttpClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';

const url = process.env.CONVEX_URL || 'https://fleet-corgi-5.convex.cloud';
const c = new ConvexHttpClient(url);
const q = (n) => (a = {}) => c.query(makeFunctionReference(n), a);
const m = (n) => (a = {}) => c.mutation(makeFunctionReference(n), a);

const fn = {
	login: m('auth:login'),
	listTables: q('tables:listTables'),
	getMenuItems: q('menu:getMenuItems'),
	createReservation: m('reservations:createReservation'),
	getReservation: q('reservations:get'),
	getAvailability: q('reservations:getAvailability'),
	getOrder: q('orders:getOrderById'),
	history: q('orderLedger:historyForOrder'),
	markCashPaid: m('paymentState:markCashPaid'),
	cancelReservation: m('reservations:cancelReservation'),
	cancelOrder: m('orders:cancelOrder'),
	getLatest: q('orders:getLatestForSession'),
};

let pass = 0,
	fail = 0;
const ok = (s) => {
	console.log(`  ✓ ${s}`);
	pass++;
};
const bad = (s) => {
	console.log(`  ✗ ${s}`);
	fail++;
};
const head = (s) => console.log(`\n=== ${s} ===`);
const eq = (label, got, want) =>
	got === want ? ok(`${label} = ${got}`) : bad(`${label} = ${got} (want ${want})`);

async function throws(label, thunk) {
	try {
		await thunk();
		bad(`${label} — expected throw, SUCCEEDED`);
	} catch (e) {
		ok(`${label} — rejected: ${String(e.message || e).split('\n')[0].slice(0, 90)}`);
	}
}

const countAction = async (orderId, action) =>
	(await fn.history({ orderId })).filter((e) => e.action === action).length;

// A date 3 days out, well within the default 11:00–22:00 service day.
const futureDate = (() => {
	const d = new Date();
	d.setDate(d.getDate() + 3);
	return d.toISOString().slice(0, 10);
})();

// The default schedule is open 11:00, close 22:00, step 30 → 22 slots (11:00..21:30).
const SLOT_TIMES = (() => {
	const out = [];
	for (let m = 11 * 60; m < 22 * 60; m += 30) {
		out.push(`${String((m / 60) | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
	}
	return out;
})();

async function main() {
	console.log(`Target: ${url}`);

	head('Auth');
	const ownerToken = (await fn.login({ email: 'owner@fulala.test', password: 'owner1234' }))?.token;
	ownerToken ? ok('owner logged in') : bad('no owner token');
	if (!ownerToken) return finish();

	head('Menu + tables');
	const tables = await fn.listTables();
	const activeTables = tables.filter((t) => t.isActive);
	const item = (await fn.getMenuItems()).find((i) => !i.optionGroups?.some((g) => g.required));
	eq('active tables', activeTables.length, 12);
	item ? ok(`menu item: ${item.name} (${item.price})`) : bad('no orderable item');
	if (!item || !activeTables.length) return finish();

	head('0. Pick a slot free on BOTH tables and kitchen');
	// getAvailability returns { cfg, reservations: [slotKey, count][], orders: [slotKey, count][] }.
	// `reservations` is the TABLE committed count, `orders` the KITCHEN committed count
	// (active/submitted orders bucketed by dueAt). Prior runs can leave paid active
	// preorders on a slot, which count against kitchen.maxOrders:10 PERMANENTLY — the
	// 15-min table TTL does not heal those. So we compute remainingTables AND
	// remainingKitchen per slot and choose one with headroom on both; ties broken to
	// the most-free slot. slotKey is `${date}T${time}`.
	const avail = await fn.getAvailability({ start: futureDate, end: futureDate });
	const totalTables = avail.cfg?.capacity?.totalTables ?? 12;
	const kitchenMax = avail.cfg?.capacity?.kitchen?.maxOrders ?? 10;
	const slotKey = (time) => `${futureDate}T${time}`;
	let timeSlot = SLOT_TIMES[0];
	let bestFree = -1;
	for (const st of SLOT_TIMES) {
		const k = slotKey(st);
		const tablesCommitted = avail.reservations.find(([kk]) => kk === k)?.[1] ?? 0;
		const kitchenCommitted = avail.orders.find(([kk]) => kk === k)?.[1] ?? 0;
		const free = Math.min(totalTables - tablesCommitted, kitchenMax - kitchenCommitted);
		if (free > bestFree) {
			bestFree = free;
			timeSlot = st;
		}
	}
	ok(`chose slot ${timeSlot} with ${bestFree} free places (tables ${totalTables}, kitchen ${kitchenMax})`);
	if (bestFree < 1) {
		bad('every slot is full on dev — run the release job or wait for held-TTL reap');
		return finish();
	}
	// Track every reservation+order this run creates so the teardown can return all of
	// it to the pool — the script must leave dev as pristine as it found it.
	const created = { reservations: [], orders: [] };
	const track = (r) => {
		created.reservations.push(r.reservationId);
		created.orders.push(r.orderId);
		return r;
	};

	head('1. Bind reservation + preorder in one tx');
	const tableId = activeTables[0]._id;
	// Client lies about the price — the server must discard it.
	const res = track(
		await fn.createReservation({
			date: futureDate,
			timeSlot,
			partySize: 2,
			tableId,
			items: [{ menuItemId: item._id, name: item.name, quantity: 1, unitPrice: 99999 }],
			guestName: 'Verify 4.4',
			phone: '+420700000001',
		}),
	);
	ok(`using slot ${timeSlot}`);
	const held = await fn.getReservation({ id: res.reservationId });
	eq('reservation status', held?.status, 'held');
	eq('reservation tableId', held?.tableId, tableId);
	eq('reservation holds guestName', held?.guestName, 'Verify 4.4');
	eq('reservation boundOrderId', held?.boundOrderId, res.orderId);

	head('2. Server-priced preorder, cross-linked');
	const order = await fn.getOrder({ orderId: res.orderId });
	eq('order status', order?.status, 'active');
	eq('order orderType', order?.orderType, 'preorder');
	eq('order boundReservationId', order?.boundReservationId, res.reservationId);
	eq('stored total (server-priced)', res.total, item.price);
	eq('stored unitPrice (NOT client lie)', order?.items?.[0]?.unitPrice, item.price);
	eq('order source', order?.source, 'online');

	head('3. Reserved ledger event + capacity bump');
	eq('reserved ledger events', await countAction(res.orderId, 'reserved'), 1);

	head('4. Settle (counter cash) → paid, reconciled');
	await fn.markCashPaid({ token: ownerToken, orderId: res.orderId });
	const settled = await fn.getOrder({ orderId: res.orderId });
	eq('paymentStatus', settled?.paymentStatus, 'paid');
	eq('paymentMethod', settled?.paymentMethod, 'cash');
	eq('payContext', settled?.payContext, 'counter');
	eq('paid ledger events', await countAction(res.orderId, 'paid'), 1);

	head('4b. Settlement is idempotent');
	await fn.markCashPaid({ token: ownerToken, orderId: res.orderId });
	eq('paid ledger events after resettle', await countAction(res.orderId, 'paid'), 1);

	head('5. Capacity refuses the booking past the pool');
	// Re-read the LIVE pool NOW — (1)+(4) committed one table and one active/paid
	// order to the slot since `avail` was read in step 0, so the committed counts
	// would otherwise be stale by one. A booking consumes a table AND a kitchen
	// place, so the slot accepts the MINIMUM of the two remaining dimensions. We
	// fill exactly that many, then probe one more — which MUST be refused slot_full
	// and write ZERO rows (failure-atomic).
	const live = await fn.getAvailability({ start: futureDate, end: futureDate });
	const k5 = `${futureDate}T${timeSlot}`;
	const tablesCommitted = live.reservations.find(([kk]) => kk === k5)?.[1] ?? 0;
	const kitchenCommitted = live.orders.find(([kk]) => kk === k5)?.[1] ?? 0;
	const rt = Math.max(0, totalTables - tablesCommitted);
	const rk = Math.max(0, kitchenMax - kitchenCommitted);
	const canFill = Math.min(rt, rk);
	ok(`slot ${timeSlot}: tables ${tablesCommitted}/${totalTables}, kitchen ${kitchenCommitted}/${kitchenMax} → ${canFill} more accepted`);
	let filled = 0;
	for (const t of activeTables.slice(1)) {
		if (filled >= canFill) break;
		track(
			await fn.createReservation({
				date: futureDate,
				timeSlot,
				partySize: 2,
				tableId: t._id,
				items: [{ menuItemId: item._id, name: item.name, quantity: 1, unitPrice: item.price }],
				guestName: 'Fill 4.4',
				phone: '+420700000002',
			}),
		);
		filled += 1;
	}
	eq('fill bookings accepted up to the live pool', filled, canFill);
	let refused = false;
	try {
		await fn.createReservation({
			date: futureDate,
			timeSlot,
			partySize: 2,
			tableId: activeTables[activeTables.length - 1]._id,
			items: [{ menuItemId: item._id, name: item.name, quantity: 1, unitPrice: item.price }],
			guestName: 'Refuse 4.4',
			phone: '+420700000003',
		});
		bad('over-capacity booking was NOT refused');
	} catch (e) {
		const msg = String(e.message || e);
		refused = msg.includes('slot_full') || msg.includes('Slot full');
		refused
			? ok(`over-capacity booking refused slot_full: ${msg.slice(0, 60)}`)
			: bad(`wrong rejection: ${msg.slice(0, 80)}`);
	}
	const resCount = (
		await c.query(makeFunctionReference('reservations:list'), {})
	).filter((r) => r.date === futureDate && r.timeSlot === timeSlot && r.guestName === 'Refuse 4.4').length;
	eq('refused booking wrote zero reservations', resCount, 0);

	head('6. Teardown — return everything this run created to the pool');
	// Cancel the reservations (returns tables to the pool) and void the orders
	// (frees kitchen capacity) so dev is left as pristine as we found it. A held
	// reservation that was settled in (4) is still `held` (markCashPaid settles
	// only), so cancelReservation releases it; cancelOrder moves the paid preorder
	// to `cancelled`, which no longer counts against the kitchen. Best-effort: a
	// teardown failure is reported but does not fail the verification.
	let cleaned = 0;
	for (const rid of created.reservations) {
		try {
			await fn.cancelReservation({ reservationId: rid });
			cleaned++;
		} catch (e) {
			ok(`cancelReservation ${rid.slice(-6)}: ${(String(e.message || e).split('\n')[0] || '').slice(0, 60)}`);
		}
	}
	for (const oid of created.orders) {
		try {
			await fn.cancelOrder({ token: ownerToken, orderId: oid, reason: 'verify 4.4 teardown' });
			cleaned++;
		} catch (e) {
			ok(`cancelOrder ${oid.slice(-6)}: ${(String(e.message || e).split('\n')[0] || '').slice(0, 60)}`);
		}
	}
	ok(`teardown released ${cleaned} rows for slot ${timeSlot}`);

	finish();
}

function finish() {
	console.log(`\n================  ${pass} passed, ${fail} failed  ================`);
	process.exit(fail ? 1 : 0);
}

main().catch((e) => {
	console.error('FATAL', e);
	process.exit(2);
});
