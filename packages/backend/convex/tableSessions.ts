/**
 * Table-scoped ordering sessions (spec: `table-sessions`) — the security
 * primitive that was previously unimplemented. Mirrors the `@fulala/domain`
 * `tableSessionMachine` (`idle → active → closed`) with the F5 idempotent
 * re-scan guarantee: scanning an already-active table returns the SAME session,
 * never a second tab.
 *
 * `openOnScan` is the single entry point a guest reaches by scanning: it
 * validates+records the scan through `qrCodes.touchScan` (so a deactivated or
 * rotated code refuses ordering and opens no session), then find-or-creates the
 * table's active session. Orders are then bound to that session in `orders.ts`.
 */

import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { touchScan } from './qrCodes.js';

/**
 * Resolve a scanned code to a table-scoped active session.
 * Throws (no session opened) for unknown/inactive/rotated codes or non-table
 * codes. Idempotent: an already-active table yields its existing session.
 */
export const openOnScan = mutation({
	args: { code: v.string() },
	handler: async (ctx, args) => {
		const qr = await touchScan(ctx, args.code); // validates active + increments scan
		if (qr.type !== 'table_order' || !qr.tableId) {
			throw new Error('This code does not open a table ordering session');
		}
		const tableId = qr.tableId;

		// Idempotent re-scan: reuse the table's existing active session (F5).
		const active = await ctx.db
			.query('tableSessions')
			.withIndex('by_table_status', (q) => q.eq('tableId', tableId).eq('status', 'active'))
			.first();
		if (active) {
			const table = await ctx.db.get(tableId);
			return { sessionId: active._id, tableId, tableCode: table?.code ?? null };
		}

		const now = Date.now();
		const sessionId = await ctx.db.insert('tableSessions', {
			tableId,
			status: 'active',
			openedAt: now,
			sessionVersion: 1,
		});
		// Reflect occupancy on the floor plan (idempotent: only when not already occupied).
		const table = await ctx.db.get(tableId);
		if (table && table.status === 'available') {
			await ctx.db.patch(tableId, { status: 'occupied' });
		}
		return { sessionId, tableId, tableCode: table?.code ?? null };
	},
});

export const getActiveSession = query({
	args: { tableId: v.id('tables') },
	handler: async (ctx, args) =>
		ctx.db
			.query('tableSessions')
			.withIndex('by_table_status', (q) => q.eq('tableId', args.tableId).eq('status', 'active'))
			.first(),
});

export const getSession = query({
	args: { sessionId: v.id('tableSessions') },
	handler: async (ctx, args) => ctx.db.get(args.sessionId),
});

/** Staff close a table: session → closed, table freed. Subsequent scans open fresh. */
export const closeSession = mutation({
	args: { sessionId: v.id('tableSessions') },
	handler: async (ctx, args) => {
		const session = await ctx.db.get(args.sessionId);
		if (!session) throw new Error('Session not found');
		if (session.status === 'closed') return { status: 'closed' as const };
		await ctx.db.patch(args.sessionId, {
			status: 'closed',
			closedAt: Date.now(),
			sessionVersion: session.sessionVersion + 1,
		});
		const table = await ctx.db.get(session.tableId);
		if (table && table.status === 'occupied') {
			await ctx.db.patch(session.tableId, { status: 'available' });
		}
		return { status: 'closed' as const };
	},
});
