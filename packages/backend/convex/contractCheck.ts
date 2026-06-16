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

export const runContractCheck = action({
	args: {},
	handler: async (ctx): Promise<{ trace: string[]; ok: boolean }> => {
		const trace: string[] = [];

		await ctx.runMutation(api.seed.seedAll, {});
		trace.push('seeded');

		// Browse the menu headlessly; pick an item with no required options.
		const menu = await ctx.runQuery(api.menu.listMenu, {});
		const item = menu.find((m) => !(m.optionGroups ?? []).some((g) => g.required));
		if (!item) throw new Error('no orderable item without required options');
		trace.push(`menu: ${menu.length} items, picked "${item.name}"`);

		const orderId = (await ctx.runMutation(api.orders.createOrder, {
			source: 'qr',
			fulfillment: 'dine-in',
		})) as Id<'orders'>;
		trace.push('created draft order');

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

		// Completion is gated on settlement — settle, then complete.
		await ctx.runMutation(api.orders.settleOrder, { orderId, settlement: 'paid' });
		trace.push('settled (paid)');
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
