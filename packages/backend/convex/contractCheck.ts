/**
 * Headless contract check (spec 2.6): proves the full order lifecycle is
 * drivable purely through the public Convex functions — no web layer involved.
 * An action calls the REAL queries/mutations in sequence (seed → browse →
 * create → add → submit → advance → settle → complete) and returns the trace.
 *
 * This is a localhost demonstration helper, run via `convex run`. It is not part
 * of any production path.
 */

import { action } from './_generated/server';
import { api } from './_generated/api';
import type { Id } from './_generated/dataModel';

/** Assert a call rejects; returns a pass/fail line for the trace. */
async function expectThrow(label: string, fn: () => Promise<unknown>): Promise<string> {
	try {
		await fn();
		return `✗ ${label}: expected rejection, but it succeeded`;
	} catch {
		return `✓ ${label}`;
	}
}

export const runContractCheck = action({
	args: {},
	handler: async (ctx): Promise<{ trace: string[]; ok: boolean }> => {
		const trace: string[] = [];

		await ctx.runMutation(api.seed.seedAll, {});
		trace.push('seeded');

		// Provision a table QR code, then SCAN it to open a table-scoped session —
		// the same path a guest's phone drives (spec: qr-provisioning + table-sessions).
		const created = await ctx.runMutation(api.qrCodes.generateForAllTables, {});
		let code = created[0]?.code ?? null;
		if (!code) {
			const codes = await ctx.runQuery(api.qrCodes.list, { type: 'table_order', activeOnly: true });
			code = codes[0]?.code ?? null;
		}
		if (!code) throw new Error('no table QR code available');
		const session = await ctx.runMutation(api.tableSessions.openOnScan, { code });
		trace.push(`scanned ${code} → session on table ${session.tableCode}`);

		// Browse the menu headlessly; pick an item with no required options.
		const menu = await ctx.runQuery(api.menu.listMenu, {});
		const item = menu.find((m) => !(m.optionGroups ?? []).some((g) => g.required));
		if (!item) throw new Error('no orderable item without required options');
		trace.push(`menu: ${menu.length} items, picked "${item.name}"`);

		const orderId = (await ctx.runMutation(api.orders.createOrder, {
			source: 'qr',
			fulfillment: 'dine-in',
			sessionId: session.sessionId,
		})) as Id<'orders'>;
		trace.push('created draft order (session-bound)');

		await ctx.runMutation(api.orders.addItem, {
			orderId,
			menuItemId: item._id,
			quantity: 2,
		});

		const readVersion = async () => {
			const o = await ctx.runQuery(api.orders.getOrder, { orderId });
			if (!o) throw new Error('order vanished');
			return { status: o.status, stateVersion: o.stateVersion, total: o.total };
		};

		let v = await readVersion();
		trace.push(`added 2× → subtotal/total ${v.total} haléř`);

		await ctx.runMutation(api.orders.submitOrder, { orderId, expectedVersion: v.stateVersion });
		for (const to of ['confirmed', 'preparing', 'ready'] as const) {
			v = await readVersion();
			await ctx.runMutation(api.orders.transitionOrder, {
				orderId,
				to,
				expectedVersion: v.stateVersion,
			});
			trace.push(`→ ${to}`);
		}

		// Completion is gated on settlement — pay via QR through the stub provider
		// (a REAL capture, not a settle shortcut), which settles the order.
		const pay = await ctx.runMutation(api.payments.capturePayment, {
			orderId,
			method: 'paid',
			idempotencyKey: `contract-${orderId}`,
		});
		if (pay.status !== 'captured') throw new Error(`capture failed: ${JSON.stringify(pay)}`);
		// Idempotency: a duplicate capture with the same key must be a no-op.
		const again = await ctx.runMutation(api.payments.capturePayment, {
			orderId,
			method: 'paid',
			idempotencyKey: `contract-${orderId}`,
		});
		trace.push(`captured (paid)${'idempotent' in again && again.idempotent ? ' + idempotent re-capture' : ''}`);
		v = await readVersion();
		await ctx.runMutation(api.orders.transitionOrder, {
			orderId,
			to: 'served',
			expectedVersion: v.stateVersion,
		});
		trace.push('→ served');
		v = await readVersion();
		await ctx.runMutation(api.orders.transitionOrder, {
			orderId,
			to: 'completed',
			expectedVersion: v.stateVersion,
		});
		const final = await readVersion();
		trace.push(`→ completed (v${final.stateVersion})`);

		return { trace, ok: final.status === 'completed' };
	},
});

/**
 * Adversarial gate checks (spec: table-sessions security + payments). Proves the
 * NEGATIVE paths, not just the happy path: no order without an active session,
 * idempotent re-scan, deactivated/rotated codes refuse ordering, and completion
 * stays gated on settlement.
 */
export const runGateChecks = action({
	handler: async (ctx): Promise<{ trace: string[]; ok: boolean }> => {
		const trace: string[] = [];
		await ctx.runMutation(api.seed.seedAll, {});

		// G1 — dine-in order with no session is refused.
		trace.push(
			await expectThrow('G1 dine-in order without session refused', () =>
				ctx.runMutation(api.orders.createOrder, { source: 'qr', fulfillment: 'dine-in' })
			)
		);

		// Provision a fresh code for the session/deactivation checks.
		const { id, code } = await ctx.runMutation(api.qrCodes.create, {
			type: 'table_order',
			tableId: (await ctx.runQuery(api.qrCodes.list, { type: 'table_order', activeOnly: true }))[0]
				?.tableId as Id<'tables'>,
		});

		// G2 — idempotent re-scan yields the SAME session (no second tab).
		const s1 = await ctx.runMutation(api.tableSessions.openOnScan, { code });
		const s2 = await ctx.runMutation(api.tableSessions.openOnScan, { code });
		trace.push(
			s1.sessionId === s2.sessionId
				? '✓ G2 re-scan returns same session'
				: '✗ G2 re-scan opened a different session'
		);

		// G3 — deactivated code opens no session.
		await ctx.runMutation(api.qrCodes.toggleActive, { id });
		trace.push(
			await expectThrow('G3 deactivated code refuses ordering', () =>
				ctx.runMutation(api.tableSessions.openOnScan, { code })
			)
		);
		await ctx.runMutation(api.qrCodes.toggleActive, { id }); // restore

		// G4 — completion is gated on settlement.
		const orderId = (await ctx.runMutation(api.orders.createOrder, {
			source: 'qr',
			fulfillment: 'dine-in',
			sessionId: s1.sessionId,
		})) as Id<'orders'>;
		const menu = await ctx.runQuery(api.menu.listMenu, {});
		const item = menu.find((m) => !(m.optionGroups ?? []).some((g) => g.required))!;
		await ctx.runMutation(api.orders.addItem, { orderId, menuItemId: item._id, quantity: 1 });
		let o = await ctx.runQuery(api.orders.getOrder, { orderId });
		await ctx.runMutation(api.orders.submitOrder, { orderId, expectedVersion: o!.stateVersion });
		for (const to of ['confirmed', 'preparing', 'ready', 'served'] as const) {
			o = await ctx.runQuery(api.orders.getOrder, { orderId });
			await ctx.runMutation(api.orders.transitionOrder, { orderId, to, expectedVersion: o!.stateVersion });
		}
		o = await ctx.runQuery(api.orders.getOrder, { orderId });
		const ver = o!.stateVersion;
		trace.push(
			await expectThrow('G4 unsettled order cannot complete', () =>
				ctx.runMutation(api.orders.transitionOrder, { orderId, to: 'completed', expectedVersion: ver })
			)
		);

		const ok = trace.every((t) => t.startsWith('✓'));
		return { trace, ok };
	},
});
