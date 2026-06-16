/**
 * Session-based auth, ported from the site app. Roles: owner/manager/staff.
 *
 * F4 (known, deferred to the owner-approved production phase): passwords are
 * SHA-256 + static salt — fine for localhost, NOT production. Swap to
 * Argon2id/scrypt before any production provisioning.
 */

import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { getUserByToken } from './lib/guards.js';

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

async function hashPassword(password: string): Promise<string> {
	const data = new TextEncoder().encode(password + 'fulala_salt_2025');
	const digest = await crypto.subtle.digest('SHA-256', data);
	return Array.from(new Uint8Array(digest))
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
}

function generateToken(): string {
	const array = new Uint8Array(32);
	crypto.getRandomValues(array);
	return Array.from(array)
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
}

export const login = mutation({
	args: {
		email: v.string(),
		password: v.string(),
		userAgent: v.optional(v.string()),
		ipAddress: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		const user = await ctx.db
			.query('adminUsers')
			.withIndex('by_email', (q) => q.eq('email', args.email.toLowerCase()))
			.unique();
		if (!user || !user.isActive) throw new Error('Invalid credentials');
		if ((await hashPassword(args.password)) !== user.passwordHash) {
			throw new Error('Invalid credentials');
		}
		const token = generateToken();
		const now = Date.now();
		await ctx.db.insert('adminSessions', {
			userId: user._id,
			token,
			expiresAt: now + SESSION_TTL_MS,
			createdAt: now,
			...(args.userAgent !== undefined ? { userAgent: args.userAgent } : {}),
			...(args.ipAddress !== undefined ? { ipAddress: args.ipAddress } : {}),
		});
		await ctx.db.patch(user._id, { lastLoginAt: now, updatedAt: now });
		return { token, role: user.role, name: user.name };
	},
});

export const logout = mutation({
	args: { token: v.string() },
	handler: async (ctx, args) => {
		const session = await ctx.db
			.query('adminSessions')
			.withIndex('by_token', (q) => q.eq('token', args.token))
			.unique();
		if (session) await ctx.db.delete(session._id);
		return { ok: true };
	},
});

export const me = query({
	args: { token: v.optional(v.string()) },
	handler: async (ctx, args) => {
		const user = await getUserByToken(ctx, args.token);
		return user ? { name: user.name, role: user.role, email: user.email } : null;
	},
});
