/**
 * menuSyncLog.ts — append-only sync run log and the queries that read it.
 *
 * Every menu-sync run (success, failure, invalid) records exactly one row here.
 * The admin surface reads `lastSync()` for the headline signal and
 * `recentSyncs(n)` for the history table. Recording is done by the effect
 * wrapper via `internal.menuSyncLog.recordSync`, so the log is always written
 * regardless of how the sync was triggered (cron, manual, on-demand).
 */

import { query, internalMutation } from './_generated/server';
import { v } from 'convex/values';

export interface SyncLogEntry {
	status: 'succeeded' | 'unchanged' | 'failed' | 'invalid';
	itemCount: number;
	created: number;
	updated: number;
	archived: number;
	error?: string;
	attemptCount: number;
	durationMs: number;
	syncedAt: number;
}

/**
 * Record one sync run. Internal: called by the effect wrapper, never by a user
 * directly. Appends a row; this table only grows and is trimmed by the nightly
 * snapshot cron if retention ever matters.
 */
export const recordSync = internalMutation({
	args: {
		status: v.union(
			v.literal('succeeded'),
			v.literal('unchanged'),
			v.literal('failed'),
			v.literal('invalid')
		),
		itemCount: v.number(),
		created: v.number(),
		updated: v.number(),
		archived: v.number(),
		error: v.optional(v.string()),
		attemptCount: v.number(),
		durationMs: v.number(),
		syncedAt: v.number(),
	},
	handler: async (ctx, args) => {
		await ctx.db.insert('menuSyncLog', args);
	},
});

/** The most recent sync run, or null if no sync has ever run. */
export const lastSync = query({
	args: {},
	handler: async (ctx) => {
		const row = await ctx.db
			.query('menuSyncLog')
			.withIndex('by_synced', (q) => q.gte('syncedAt', 0))
			.order('desc')
			.first();
		return row ?? null;
	},
});

/** The most recent `n` sync runs, newest first. */
export const recentSyncs = query({
	args: { n: v.number() },
	handler: async (ctx, args) => {
		return await ctx.db
			.query('menuSyncLog')
			.withIndex('by_synced', (q) => q.gte('syncedAt', 0))
			.order('desc')
			.take(Math.max(0, Math.min(args.n, 100)));
	},
});
