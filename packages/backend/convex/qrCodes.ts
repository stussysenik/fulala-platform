/**
 * QR provisioning on the canonical backend (spec: `qr-provisioning`).
 *
 * Ported from the proven transitional `apps/web-site/convex/qrCodes.ts`, adapted
 * to the canonical schema and corrected per spec:
 *  - The canonical `qrCodes` table stores NO `url` — only the stable `code`. The
 *    resolvable URL is derived from a caller-supplied `baseUrl` (tunnel/domain
 *    varies; we never persist a deployment URL — same principle as `media`).
 *  - Linkage to a table is via `tableId` + the `by_table` index (the canonical
 *    `tables` row has no `qrCodeId` back-reference).
 *  - **Rotation preserves scan history**: a rotated code keeps its `scansCount`
 *    and records `rotatedAt` (the transitional version reset the count — a spec
 *    violation we fix here).
 *
 * `touchScan` is the single validate-and-increment code path, shared by the
 * standalone `recordScan` mutation and `tableSessions.openOnScan`, so scan
 * accounting and the active-code gate are defined exactly once.
 */

import { v } from 'convex/values';
import { mutation, query, type MutationCtx } from './_generated/server';
import type { Doc } from './_generated/dataModel';

const qrTypeV = v.union(
	v.literal('table_order'),
	v.literal('menu_view'),
	v.literal('reservation')
);

/** Path a scanned code resolves to, by type — the client prefixes its baseUrl. */
function pathFor(type: Doc<'qrCodes'>['type'], code: string): string {
	if (type === 'table_order') return `/order/${code}`;
	if (type === 'menu_view') return `/menu?qr=${code}`;
	return `/reservations?qr=${code}`;
}

function generateCode(type: Doc<'qrCodes'>['type']): string {
	const prefix = type === 'table_order' ? 'TBL' : type === 'menu_view' ? 'MNU' : 'RSV';
	const random = Math.random().toString(36).substring(2, 8).toUpperCase();
	return `${prefix}-${random}`;
}

/**
 * Validate a scanned code is active, then increment its scan accounting.
 * Throws on unknown/inactive codes so callers can refuse ordering. Returns the
 * (pre-increment) code doc for convenience. Shared internal helper — not a
 * public function.
 */
export async function touchScan(ctx: MutationCtx, code: string): Promise<Doc<'qrCodes'>> {
	const qr = await ctx.db
		.query('qrCodes')
		.withIndex('by_code', (q) => q.eq('code', code))
		.first();
	if (!qr) throw new Error('Invalid QR code');
	if (!qr.isActive) throw new Error('QR code is inactive');
	await ctx.db.patch(qr._id, {
		scansCount: qr.scansCount + 1,
		lastScannedAt: Date.now(),
	});
	return qr;
}

// ── Queries ──────────────────────────────────────────────────────────────────

export const list = query({
	args: { type: v.optional(qrTypeV), activeOnly: v.optional(v.boolean()) },
	handler: async (ctx, args) => {
		const codes = args.type
			? await ctx.db
					.query('qrCodes')
					.withIndex('by_type', (q) =>
						q.eq('type', args.type!).eq('isActive', args.activeOnly ?? true)
					)
					.collect()
			: await ctx.db.query('qrCodes').collect();

		return Promise.all(
			codes.map(async (code) => ({
				...code,
				path: pathFor(code.type, code.code),
				table: code.tableId ? await ctx.db.get(code.tableId) : null,
			}))
		);
	},
});

export const get = query({
	args: { id: v.id('qrCodes') },
	handler: async (ctx, args) => {
		const code = await ctx.db.get(args.id);
		if (!code) return null;
		return {
			...code,
			path: pathFor(code.type, code.code),
			table: code.tableId ? await ctx.db.get(code.tableId) : null,
		};
	},
});

export const getByCode = query({
	args: { code: v.string() },
	handler: async (ctx, args) => {
		const qr = await ctx.db
			.query('qrCodes')
			.withIndex('by_code', (q) => q.eq('code', args.code))
			.first();
		if (!qr) return null;
		return {
			...qr,
			path: pathFor(qr.type, qr.code),
			table: qr.tableId ? await ctx.db.get(qr.tableId) : null,
		};
	},
});

export const getByTable = query({
	args: { tableId: v.id('tables') },
	handler: async (ctx, args) =>
		ctx.db
			.query('qrCodes')
			.withIndex('by_table', (q) => q.eq('tableId', args.tableId))
			.first(),
});

export const getStats = query({
	args: {},
	handler: async (ctx) => {
		const codes = await ctx.db.query('qrCodes').collect();
		const active = codes.filter((c) => c.isActive);
		return {
			total: codes.length,
			active: active.length,
			inactive: codes.length - active.length,
			totalScans: codes.reduce((sum, c) => sum + c.scansCount, 0),
			tableOrderCodes: codes.filter((c) => c.type === 'table_order').length,
			menuViewCodes: codes.filter((c) => c.type === 'menu_view').length,
			reservationCodes: codes.filter((c) => c.type === 'reservation').length,
		};
	},
});

// ── Mutations ──────────────────────────────────────────────────────────────────

export const create = mutation({
	args: { type: qrTypeV, tableId: v.optional(v.id('tables')) },
	handler: async (ctx, args) => {
		const code = generateCode(args.type);
		const id = await ctx.db.insert('qrCodes', {
			type: args.type,
			...(args.tableId ? { tableId: args.tableId } : {}),
			code,
			isActive: true,
			scansCount: 0,
			createdAt: Date.now(),
		});
		return { id, code, path: pathFor(args.type, code) };
	},
});

/** One active table_order code per active table that lacks one. Idempotent. */
export const generateForAllTables = mutation({
	args: {},
	handler: async (ctx) => {
		const tables = await ctx.db
			.query('tables')
			.withIndex('by_active', (q) => q.eq('isActive', true))
			.collect();

		const created: Array<{ tableId: Doc<'tables'>['_id']; code: string }> = [];
		for (const table of tables) {
			const existing = await ctx.db
				.query('qrCodes')
				.withIndex('by_table', (q) => q.eq('tableId', table._id))
				.first();
			if (existing) continue; // leave already-coded tables unchanged
			const code = generateCode('table_order');
			await ctx.db.insert('qrCodes', {
				type: 'table_order',
				tableId: table._id,
				code,
				isActive: true,
				scansCount: 0,
				createdAt: Date.now(),
			});
			created.push({ tableId: table._id, code });
		}
		return created;
	},
});

/** Standalone scan recorder (validates active + increments). */
export const recordScan = mutation({
	args: { code: v.string() },
	handler: async (ctx, args) => touchScan(ctx, args.code),
});

export const toggleActive = mutation({
	args: { id: v.id('qrCodes') },
	handler: async (ctx, args) => {
		const qr = await ctx.db.get(args.id);
		if (!qr) throw new Error('QR code not found');
		await ctx.db.patch(args.id, { isActive: !qr.isActive });
		return { isActive: !qr.isActive };
	},
});

/**
 * Rotate: issue a new code, invalidate the old one, **retain scan history**.
 * The previous code string no longer exists, so its scans can't open a session;
 * `scansCount` is carried forward and `rotatedAt` is stamped (spec).
 */
export const regenerate = mutation({
	args: { id: v.id('qrCodes') },
	handler: async (ctx, args) => {
		const qr = await ctx.db.get(args.id);
		if (!qr) throw new Error('QR code not found');
		const newCode = generateCode(qr.type);
		await ctx.db.patch(args.id, {
			code: newCode,
			isActive: true,
			rotatedAt: Date.now(),
			// scansCount intentionally preserved (history retained).
		});
		return { code: newCode };
	},
});

export const remove = mutation({
	args: { id: v.id('qrCodes') },
	handler: async (ctx, args) => {
		const qr = await ctx.db.get(args.id);
		if (!qr) throw new Error('QR code not found');
		await ctx.db.delete(args.id);
	},
});
