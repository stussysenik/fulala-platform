/**
 * Concurrency + fault-injection stress harness (spec: commerce-verification —
 * "Concurrency stress harness against the live backend" + "Fault injection on
 * the payment path"). Drives the LOCAL canonical deployment with parallel actors
 * and asserts the financial + state invariants hold under contention. This is the
 * executable proof behind the "cannot fail" bar — Convex serializable OCC plus
 * our `stateVersion`/idempotency are the mechanisms; this script is the evidence.
 *
 *   node scripts/stress.mjs            # against CONVEX_URL or 127.0.0.1:3210
 *
 * LOCAL ONLY. Refuses to run against a non-local URL so it can never touch prod.
 * Exits non-zero naming the first violated invariant (merge-gate semantics).
 */
import { ConvexHttpClient } from 'convex/browser';
import { api } from '../convex/_generated/api.js';

const URL = process.env.CONVEX_URL ?? 'http://127.0.0.1:3210';
if (!/(127\.0\.0\.1|localhost):/.test(URL)) {
	console.error(`✗ Refusing to stress a non-local deployment: ${URL}`);
	process.exit(2);
}
const client = new ConvexHttpClient(URL);
const N = 8; // parallel actors per race
const results = [];
const record = (name, ok, detail) => {
	results.push({ name, ok, detail });
	console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/** A flat-priced item with no required options, so placeOrder needs no selections. */
async function pickSimpleItem() {
	const menu = await client.query(api.menu.listMenu, {});
	const item = menu.find(
		(m) => (m.price ?? 0) > 0 && (!m.options || m.options.length === 0)
	);
	if (!item) throw new Error('No flat-priced option-free menu item found to stress with.');
	return item._id;
}

async function placeSubmittedOrder(menuItemId) {
	return client.mutation(api.orders.placeOrder, {
		source: 'online',
		fulfillment: 'takeout',
		items: [{ menuItemId, quantity: 1 }],
		customerName: 'Stress Bot',
	});
}

const settled = (rs) => rs.filter((r) => r.status === 'fulfilled');
const rejected = (rs) => rs.filter((r) => r.status === 'rejected');

// ── S1: concurrent double-capture charges exactly once ──────────────────────
async function s1_doubleCapture(menuItemId) {
	const { orderId } = await placeSubmittedOrder(menuItemId);
	const rs = await Promise.allSettled(
		Array.from({ length: N }, () =>
			client.mutation(api.payments.capturePayment, {
				orderId,
				method: 'paid',
				idempotencyKey: orderId, // same key → at-most-once
			})
		)
	);
	const capturedIds = new Set(
		settled(rs)
			.map((r) => r.value)
			.filter((v) => v && v.status === 'captured')
			.map((v) => String(v.paymentId))
	);
	const order = await client.query(api.orders.getOrder, { orderId });
	const ok = capturedIds.size === 1 && order.settled === true;
	record('S1 double-capture charges once', ok, `distinct captured rows=${capturedIds.size}, settled=${order.settled}`);
}

// ── S2: racing transitions respect stateVersion ─────────────────────────────
async function s2_versionRace(menuItemId) {
	const { orderId } = await placeSubmittedOrder(menuItemId);
	const before = await client.query(api.orders.getOrder, { orderId });
	const v = before.stateVersion;
	const rs = await Promise.allSettled(
		Array.from({ length: N }, () =>
			client.mutation(api.orders.transitionOrder, {
				orderId,
				to: 'confirmed',
				expectedVersion: v,
			})
		)
	);
	const after = await client.query(api.orders.getOrder, { orderId });
	const ok = settled(rs).length === 1 && rejected(rs).length === N - 1 && after.status === 'confirmed';
	record('S2 version-race: one winner', ok, `wins=${settled(rs).length}, stale-rejected=${rejected(rs).length}, status=${after.status}`);
}

// ── S3: concurrent double-submit yields one submitted order ─────────────────
async function s3_submitRace(menuItemId) {
	// createOrder returns the inserted order id directly (not wrapped).
	const orderId = await client.mutation(api.orders.createOrder, {
		source: 'online',
		fulfillment: 'takeout',
	});
	await client.mutation(api.orders.addItem, { orderId, menuItemId, quantity: 1 });
	const before = await client.query(api.orders.getOrder, { orderId });
	const rs = await Promise.allSettled(
		Array.from({ length: N }, () =>
			client.mutation(api.orders.submitOrder, { orderId, expectedVersion: before.stateVersion })
		)
	);
	const after = await client.query(api.orders.getOrder, { orderId });
	const ok = settled(rs).length === 1 && after.status === 'submitted';
	record('S3 double-submit: one order', ok, `wins=${settled(rs).length}, status=${after.status}`);
}

// ── S4: parallel QR scans open exactly one session ──────────────────────────
async function s4_parallelScan() {
	const codes = await client.query(api.qrCodes.list, {});
	const code = codes.find((c) => c.isActive && c.type === 'table_order')?.code;
	if (!code) return record('S4 parallel-scan: one session', false, 'no active table_order QR code');
	const rs = await Promise.allSettled(
		Array.from({ length: N }, () => client.mutation(api.tableSessions.openOnScan, { code }))
	);
	const sessionIds = new Set(
		settled(rs)
			.map((r) => r.value)
			.map((v) => String(v?.sessionId ?? v?._id ?? v))
	);
	const ok = sessionIds.size === 1;
	record('S4 parallel-scan: one session', ok, `distinct sessions=${sessionIds.size}`);
}

// ── S5/S6: fault injection — decline/unavailable leaves order re-payable ────
async function s5_faultThenRecover(menuItemId, simulate) {
	const { orderId } = await placeSubmittedOrder(menuItemId);
	const fail = await client.mutation(api.payments.capturePayment, {
		orderId,
		method: 'paid',
		idempotencyKey: orderId,
		simulate,
	});
	const mid = await client.query(api.orders.getOrder, { orderId });
	if (fail.status !== 'failed' || mid.settled) {
		return record(`S5 fault(${simulate}) no phantom capture`, false, `status=${fail.status}, settled=${mid.settled}`);
	}
	// Order must remain re-payable: a real capture now succeeds and settles.
	const ok2 = await client.mutation(api.payments.capturePayment, {
		orderId,
		method: 'paid',
		idempotencyKey: orderId,
	});
	const after = await client.query(api.orders.getOrder, { orderId });
	const ok = ok2.status === 'captured' && after.settled === true;
	record(`S5 fault(${simulate}) recovers & re-pays`, ok, `recovered=${ok2.status}, settled=${after.settled}`);
}

// ── S6: duplicate webhook delivery settles exactly once ─────────────────────
async function s6_duplicateWebhook(menuItemId) {
	const { orderId } = await placeSubmittedOrder(menuItemId);
	const eventKey = `evt_${orderId}`; // same provider event id, delivered N times
	const rs = await Promise.allSettled(
		Array.from({ length: N }, () =>
			client.mutation(api.payments.devSimulateProviderEvent, {
				orderId,
				provider: 'stub',
				eventKey,
				outcome: 'captured',
			})
		)
	);
	const applied = settled(rs)
		.map((r) => r.value)
		.filter((v) => v && v.applied === true).length;
	const order = await client.query(api.orders.getOrder, { orderId });
	const ok = applied === 1 && order.settled === true;
	record('S6 duplicate-webhook settles once', ok, `applied=${applied}/${N}, settled=${order.settled}`);
}

async function main() {
	console.log(`stress: driving ${URL} with ${N} parallel actors per race\n`);
	const item = await pickSimpleItem();
	await s1_doubleCapture(item);
	await s2_versionRace(item);
	await s3_submitRace(item);
	await s4_parallelScan();
	await s5_faultThenRecover(item, 'decline');
	await s5_faultThenRecover(item, 'unavailable');
	await s6_duplicateWebhook(item);

	const failed = results.filter((r) => !r.ok);
	console.log(`\n${results.length - failed.length}/${results.length} invariants held.`);
	if (failed.length) {
		console.error(`✗ VIOLATED: ${failed.map((f) => f.name).join('; ')}`);
		process.exit(1);
	}
	console.log('✓ All commerce concurrency/fault invariants held.');
}

main().catch((e) => {
	console.error('✗ stress harness error:', e?.message ?? e);
	process.exit(1);
});
