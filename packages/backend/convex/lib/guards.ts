/**
 * Auth guards — every staff/admin mutation funnels through here so an
 * unauthenticated or under-privileged caller is rejected uniformly (spec:
 * "staff operations require auth", roles owner > manager > staff).
 */

import type { Doc } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';

export type Role = 'owner' | 'manager' | 'staff';

// Higher number = more privilege. A guard requiring `staff` admits everyone;
// requiring `owner` admits only owners.
const RANK: Record<Role, number> = { staff: 1, manager: 2, owner: 3 };

/** Resolve the live admin user behind a session token, or null. */
export async function getUserByToken(
	ctx: QueryCtx | MutationCtx,
	token: string | undefined
): Promise<Doc<'adminUsers'> | null> {
	if (!token) return null;
	const session = await ctx.db
		.query('adminSessions')
		.withIndex('by_token', (q) => q.eq('token', token))
		.unique();
	if (!session || session.expiresAt < Date.now()) return null;
	const user = await ctx.db.get(session.userId);
	return user && user.isActive ? user : null;
}

/** Throw unless the token belongs to an active user with at least `min` rank. */
export async function requireRole(
	ctx: QueryCtx | MutationCtx,
	token: string | undefined,
	min: Role
): Promise<Doc<'adminUsers'>> {
	const user = await getUserByToken(ctx, token);
	if (!user) throw new Error('Unauthorized: valid staff session required');
	if (RANK[user.role] < RANK[min]) {
		throw new Error(`Forbidden: requires ${min} role, caller is ${user.role}`);
	}
	return user;
}
