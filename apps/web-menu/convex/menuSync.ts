/**
 * menuSync.ts — the Convex-side wiring that turns the generic sync effect into
 * a runnable, scheduled job against this deployment.
 *
 * One database, one product: the live menu and the ordering mirror are the same
 * `menuItems` table. So "fetch the live menu" reads that table (the canonical
 * published state), the effect normalizes + validates it, and `applyMenuSync`
 * reconciles the mirror idempotently. This module is the thin glue between the
 * ctx-free effect (effect/menuSyncEffect.ts) and Convex's runtime:
 *   - `fetchLiveMenu`   — the read side, a query that returns the canonical menu
 *                         as the `LiveMenuItem[]` shape the normalizer expects.
 *   - `runMenuSync`     — the write/orchestration side: a mutation the cron and
 *                         the admin "sync now" button call. It injects ctx-bound
 *                         handlers into the effect, so the effect itself stays
 *                         free of Convex context and unit-testable.
 *
 * Auth: a manual/admin trigger passes a token (enforces MANAGER_PLUS); the cron
 * trigger passes none and is trusted as the platform itself.
 */

import { query, mutation } from './_generated/server';
import { v } from 'convex/values';
import { api, internal } from './_generated/api';
import { requireRole, MANAGER_PLUS } from './auth';
import { menuSyncEffect, SYNC_POLICY, type MenuSyncResult } from './effect/menuSyncEffect';
import type { LiveMenuItem } from '../src/lib/menu/normalize';
import type { Doc } from './_generated/dataModel';

/**
 * The read side. Returns the canonical live menu — every `menuItems` row, mapped
 * to the `LiveMenuItem` shape the normalizer consumes. The normalizer validates
 * and canonicalizes; the diff then reconciles what the mirror actually stores.
 *
 * Includes archived items so the diff has the complete canonical picture: an
 * item the live menu has been un-archived by an admin surfaces here with no
 * `archivedAt`, and the write layer re-activates it.
 */
export const fetchLiveMenu = query({
	args: {},
	handler: async (ctx): Promise<LiveMenuItem[]> => {
		const rows = await ctx.db.query('menuItems').collect();
		return rows.map((doc) => {
			const d = doc as Doc<'menuItems'>;
			return {
				name: d.name,
				price: d.price,
				categoryId: d.categoryId,
				isAvailable: d.isAvailable,
				sortOrder: d.sortOrder,
				description: d.description,
				dietaryTags: d.dietaryTags,
				allergenCodes: d.allergenCodes,
				allergens: d.allergenNumbers,
				imageUrl: d.imageUrl,
				nameLocal: d.nameLocal,
				nameChinese: d.nameChinese,
				quantity: d.quantity,
			} satisfies LiveMenuItem;
		});
	},
});

/**
 * Run one menu-sync cycle. The single entry point for both the cron schedule and
 * the admin "sync now" button. Wires ctx-bound handlers into the effect, which
 * fetches → normalizes → validates → applies → logs, and never throws: every
 * outcome comes back as a `MenuSyncResult` the caller can surface or ignore.
 */
export const runMenuSync = mutation({
	args: {
		token: v.optional(v.string()),
	},
	handler: async (ctx, args): Promise<MenuSyncResult> => {
		if (args.token !== undefined) {
			await requireRole(ctx, args.token, MANAGER_PLUS);
		}

		return menuSyncEffect(
			{
				fetchLiveMenu: () => ctx.runQuery(api.menuSync.fetchLiveMenu, {}),
			applyMenuSync: (items) =>
					ctx.runMutation(api.menuItems.applyMenuSync, {
						items,
						token: args.token,
					}),
				recordLog: async (entry) => {
					await ctx.runMutation(internal.menuSyncLog.recordSync, entry);
				},
			},
			{ policy: SYNC_POLICY }
		);
	},
});
