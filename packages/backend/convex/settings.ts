/**
 * Settings — the single key/value config store. VAT lives here so every surface
 * reads one rate (spec: "VAT configured once"). The default mirrors
 * `@fulala/domain`'s DEFAULT_VAT_CONFIG (12% inclusive, the CZ food rate).
 */

import { v } from 'convex/values';
import { DEFAULT_VAT_CONFIG, parseVatConfig, type VatConfig } from '@fulala/domain';
import { mutation, query, type QueryCtx } from './_generated/server';

const VAT_KEY = 'vat-config';

/** Read the effective VAT config, falling back to the canonical default. */
export async function readVatConfig(ctx: QueryCtx): Promise<VatConfig> {
	const row = await ctx.db
		.query('settings')
		.withIndex('by_key', (q) => q.eq('key', VAT_KEY))
		.unique();
	return row ? parseVatConfig(row.value) : DEFAULT_VAT_CONFIG;
}

export const getVatConfig = query({
	args: {},
	handler: async (ctx): Promise<VatConfig> => readVatConfig(ctx),
});

export const setVatConfig = mutation({
	args: { rate: v.number(), mode: v.union(v.literal('inclusive'), v.literal('exclusive')) },
	handler: async (ctx, args) => {
		// Validate through the domain parser so junk can never be stored.
		const next = parseVatConfig({ rate: args.rate, mode: args.mode });
		const existing = await ctx.db
			.query('settings')
			.withIndex('by_key', (q) => q.eq('key', VAT_KEY))
			.unique();
		const patch = { key: VAT_KEY, value: next, updatedAt: Date.now() };
		if (existing) await ctx.db.patch(existing._id, patch);
		else await ctx.db.insert('settings', patch);
		return next;
	},
});
