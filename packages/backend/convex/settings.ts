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

// ── Ordering kill switch ──────────────────────────────────────────────────────
// The /order surface ships DARK: the page only enables the cart/checkout flow
// once this flag arrives as an affirmative `true` from the server. An absent row
// (un-seeded deployment, query still loading, or a failed call) MUST read as OFF
// so a stray boot can never accept live orders. seed.ts turns it on for local
// demos; the admin toggle (`setOrderingEnabled`) flips it in production.

const ORDERING_ENABLED_KEY = 'ordering-enabled';

/** Whether the self-order flow is live. Defaults to `false` when unconfigured. */
export const getOrderingEnabled = query({
	args: {},
	handler: async (ctx): Promise<boolean> => {
		const row = await ctx.db
			.query('settings')
			.withIndex('by_key', (q) => q.eq('key', ORDERING_ENABLED_KEY))
			.unique();
		// Coerce explicitly: only a stored `true` enables ordering.
		return row?.value === true;
	},
});

/** Admin toggle for the self-order flow. */
export const setOrderingEnabled = mutation({
	args: { enabled: v.boolean() },
	handler: async (ctx, args) => {
		const existing = await ctx.db
			.query('settings')
			.withIndex('by_key', (q) => q.eq('key', ORDERING_ENABLED_KEY))
			.unique();
		const patch = { key: ORDERING_ENABLED_KEY, value: args.enabled, updatedAt: Date.now() };
		if (existing) await ctx.db.patch(existing._id, patch);
		else await ctx.db.insert('settings', patch);
		return args.enabled;
	},
});

// ── Menu-surface settings (centralized from the legacy web-menu backend) ──────
// These read from the same generic `settings` key/value store. Both return a
// safe empty shape when unconfigured, so an un-seeded deployment renders the
// menu with sensible defaults (no schedule banner; all display flags on).

const MENU_SCHEDULE_KEY = 'menu-schedule';
const PAGE_SETTINGS_KEY = 'page-settings';
const OPENING_HOURS_KEY = 'opening-hours';

type OpeningHours = {
	monday: { open: string; close: string }[];
	tuesday: { open: string; close: string }[];
	wednesday: { open: string; close: string }[];
	thursday: { open: string; close: string }[];
	friday: { open: string; close: string }[];
	saturday: { open: string; close: string }[];
	sunday: { open: string; close: string }[];
};

const DEFAULT_OPENING_HOURS: OpeningHours = {
	monday: [{ open: '11:00', close: '22:00' }],
	tuesday: [{ open: '11:00', close: '22:00' }],
	wednesday: [{ open: '11:00', close: '22:00' }],
	thursday: [{ open: '11:00', close: '22:00' }],
	friday: [{ open: '11:00', close: '22:00' }],
	saturday: [{ open: '11:00', close: '22:00' }],
	sunday: [{ open: '11:00', close: '22:00' }],
};

/** Read the current opening hours config, falling back to defaults. */
export async function readOpeningHours(ctx: QueryCtx): Promise<OpeningHours> {
	const row = await ctx.db
		.query('settings')
		.withIndex('by_key', (q) => q.eq('key', OPENING_HOURS_KEY))
		.unique();
	return row ? (row.value as OpeningHours) : DEFAULT_OPENING_HOURS;
}

/** Current opening hours config. */
export const getOpeningHours = query({
	args: {},
	handler: async (ctx): Promise<OpeningHours> => readOpeningHours(ctx),
});

export const setOpeningHours = mutation({
	args: { hours: v.any() },
	handler: async (ctx, args) => {
		const existing = await ctx.db
			.query('settings')
			.withIndex('by_key', (q) => q.eq('key', OPENING_HOURS_KEY))
			.unique();
		const patch = { key: OPENING_HOURS_KEY, value: args.hours, updatedAt: Date.now() };
		if (existing) await ctx.db.patch(existing._id, patch);
		else await ctx.db.insert('settings', patch);
		return args.hours;
	},
});

type MenuSchedule = {
	weekNumber: number;
	monthLabel: string;
	year: number;
	startDate: string;
	endDate: string;
};

type PageSettings = {
	showImages?: boolean;
	showChinese?: boolean;
	showAllergens?: boolean;
	isActive?: boolean;
};

/** Current menu week schedule, or null when none is configured. */
export const getMenuSchedule = query({
	args: {},
	handler: async (ctx): Promise<MenuSchedule | null> => {
		const row = await ctx.db
			.query('settings')
			.withIndex('by_key', (q) => q.eq('key', MENU_SCHEDULE_KEY))
			.unique();
		return row ? (row.value as MenuSchedule) : null;
	},
});

/** Per-slug display settings map (e.g. `home`), or `{}` when unconfigured. */
export const getPageSettings = query({
	args: {},
	handler: async (ctx): Promise<Record<string, PageSettings>> => {
		const row = await ctx.db
			.query('settings')
			.withIndex('by_key', (q) => q.eq('key', PAGE_SETTINGS_KEY))
			.unique();
		return row ? ((row.value as Record<string, PageSettings>) ?? {}) : {};
	},
});
