/**
 * Display analytics — lightweight session telemetry for the menu/TV surfaces.
 *
 * The menu surfaces' <AnalyticsTracker> opens a session on mount and closes it
 * on unmount. These are MUTATIONS (fire-and-forget writes), not subscriptions,
 * so a missing path errors only that one call — but the surfaces import them
 * from the canonical `api`, so they belong here alongside the menu reads they
 * sit next to. Centralized from the legacy web-menu backend.
 */

import { v } from 'convex/values';
import { mutation } from './_generated/server';

/** Open a display session. Returns the row id (unused by the client). */
export const startSession = mutation({
	args: {
		sessionId: v.string(),
		displayType: v.string(),
		viewportSize: v.optional(v.object({ width: v.number(), height: v.number() })),
	},
	handler: async (ctx, args) => {
		return await ctx.db.insert('displayAnalytics', {
			sessionId: args.sessionId,
			displayType: args.displayType,
			startedAt: Date.now(),
			// Spread only when present — `exactOptionalPropertyTypes` forbids an
			// explicit `undefined` for an optional field.
			...(args.viewportSize ? { viewportSize: args.viewportSize } : {}),
		});
	},
});

/** Close the open session for `sessionId`. No-op if already closed/absent. */
export const endSession = mutation({
	args: { sessionId: v.string() },
	handler: async (ctx, args) => {
		const session = await ctx.db
			.query('displayAnalytics')
			.withIndex('by_session', (q) => q.eq('sessionId', args.sessionId))
			.first();

		if (session && !session.endedAt) {
			await ctx.db.patch(session._id, { endedAt: Date.now() });
			return true;
		}
		return false;
	},
});
