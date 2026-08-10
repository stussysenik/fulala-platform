/**
 * Engineering ticketing — the Convex layer over the ticket tables.
 *
 * Mutations resolve the actor from the token, enforce role gates (see `auth.ts` tiers),
 * run the status transition through the PURE `assertTransition` (the single source of what
 * is allowed), and append an append-only, hash-chained `ticketEvents` row — the same
 * provenance model as `orderLedger`. Queries read tickets + events; the board is a read of
 * these, never a second source.
 *
 * Hashing mirrors `src/lib/domain/ledger.ts` exactly: per-ticket `seq`, `prevHash`/`hash`
 * over a canonical core, `GENESIS_HASH` for seq 1. Web Crypto `sha256Hex` runs identically
 * in Node (Vitest) and Convex.
 */
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { requireRole, getUserFromToken, WAITER_PLUS, MANAGER_PLUS, KITCHEN_PLUS } from "./auth";
import { assertTransition } from "../src/lib/domain/tickets/workflow";
import { canonicalize, sha256Hex } from "../src/lib/domain/ledger";

export const GENESIS_HASH = "0".repeat(64);

interface EventCore {
	ticketId: string;
	seq: number;
	type: string;
	actor: string;
	summary: string;
	prevHash: string;
	at: number;
}

async function hashEventCore(core: EventCore): Promise<string> {
	return sha256Hex(canonicalize(core));
}

/** Append one hash-chained event to a ticket; returns the new seq + hash. */
async function appendEvent(
	ctx: any,
	args: {
		ticketId: string;
		type: string;
		actor: string;
		summary: string;
		fromStatus?: string;
		toStatus?: string;
		comment?: string;
		changes?: unknown;
	},
) {
	const prior = await ctx.db
		.query("ticketEvents")
		.withIndex("by_ticket", (q: any) => q.eq("ticketId", args.ticketId))
		.order("desc")
		.first();
	const seq = prior ? (prior.seq as number) + 1 : 1;
	const prevHash = prior ? (prior.hash as string) : GENESIS_HASH;
	const core: EventCore = {
		ticketId: args.ticketId,
		seq,
		type: args.type,
		actor: args.actor,
		summary: args.summary,
		prevHash,
		at: Date.now(),
	};
	const hash = await hashEventCore(core);
	await ctx.db.insert("ticketEvents", {
		ticketId: args.ticketId,
		seq,
		type: args.type,
		actor: args.actor,
		summary: args.summary,
		prevHash,
		hash,
		at: core.at,
		...(args.fromStatus ? { fromStatus: args.fromStatus } : {}),
		...(args.toStatus ? { toStatus: args.toStatus } : {}),
		...(args.comment ? { comment: args.comment } : {}),
		...(args.changes !== undefined ? { changes: args.changes } : {}),
	});
	return { seq, hash };
}

export const createTicket = mutation({
	args: {
		title: v.string(),
		description: v.string(),
		priority: v.union(
			v.literal("low"),
			v.literal("medium"),
			v.literal("high"),
			v.literal("urgent"),
		),
		area: v.union(
			v.literal("kitchen"),
			v.literal("front_of_house"),
			v.literal("bar"),
			v.literal("delivery"),
			v.literal("maintenance"),
			v.literal("admin"),
		),
		dueAt: v.optional(v.number()),
		orderId: v.optional(v.id("customerOrders")),
		token: v.string(),
	},
	handler: async (ctx, args) => {
		const user = await requireRole(ctx, args.token, WAITER_PLUS);
		const now = Date.now();
		const ticketId = await ctx.db.insert("tickets", {
			title: args.title,
			description: args.description,
			status: "open",
			priority: args.priority,
			area: args.area,
			reporter: user._id,
			...(args.orderId ? { orderId: args.orderId } : {}),
			...(args.dueAt != null ? { dueAt: args.dueAt } : {}),
			createdAt: now,
			updatedAt: now,
		});
		await appendEvent(ctx, {
			ticketId,
			type: "created",
			actor: user._id,
			summary: `Opened "${args.title}"`,
		});
		return ticketId;
	},
});

export const changeStatus = mutation({
	args: {
		ticketId: v.id("tickets"),
		to: v.union(
			v.literal("open"),
			v.literal("in_progress"),
			v.literal("done"),
			v.literal("blocked"),
			v.literal("cancelled"),
		),
		reason: v.optional(v.string()),
		token: v.string(),
	},
	handler: async (ctx, args) => {
		const user = await getUserFromToken(ctx, args.token);
		if (!user) throw new Error("Unauthorized — please sign in");
		const ticket = await ctx.db.get(args.ticketId);
		if (!ticket) throw new Error("Ticket not found");

		// The assignee may move their own tickets; anyone else needs a manager.
		const isAssignee = ticket.assignee != null && ticket.assignee === user._id;
		if (!isAssignee) {
			await requireRole(ctx, args.token, MANAGER_PLUS);
		}

		const from = ticket.status;
		assertTransition(from, args.to); // throws on illegal — no event written
		await ctx.db.patch(args.ticketId, { status: args.to, updatedAt: Date.now() });
		await appendEvent(ctx, {
			ticketId: args.ticketId,
			type: "status_changed",
			actor: user._id,
			summary: args.reason ?? `Status ${from} → ${args.to}`,
			fromStatus: from,
			toStatus: args.to,
		});
	},
});

export const assignTicket = mutation({
	args: { ticketId: v.id("tickets"), assignee: v.id("adminUsers"), token: v.string() },
	handler: async (ctx, args) => {
		await requireRole(ctx, args.token, MANAGER_PLUS);
		const ticket = await ctx.db.get(args.ticketId);
		if (!ticket) throw new Error("Ticket not found");
		await ctx.db.patch(args.ticketId, { assignee: args.assignee, updatedAt: Date.now() });
		await appendEvent(ctx, {
			ticketId: args.ticketId,
			type: "assigned",
			actor: (await getUserFromToken(ctx, args.token))?._id ?? "unknown",
			summary: `Assigned to ${args.assignee}`,
			changes: { assignedTo: args.assignee },
		});
	},
});

export const commentOnTicket = mutation({
	args: { ticketId: v.id("tickets"), body: v.string(), token: v.string() },
	handler: async (ctx, args) => {
		const user = await requireRole(ctx, args.token, WAITER_PLUS);
		const ticket = await ctx.db.get(args.ticketId);
		if (!ticket) throw new Error("Ticket not found");
		await ctx.db.patch(args.ticketId, { updatedAt: Date.now() });
		await appendEvent(ctx, {
			ticketId: args.ticketId,
			type: "commented",
			actor: user._id,
			summary: "Commented",
			comment: args.body,
		});
	},
});

export const listTickets = query({
	args: {
		status: v.optional(
			v.union(
				v.literal("open"),
				v.literal("in_progress"),
				v.literal("done"),
				v.literal("blocked"),
				v.literal("cancelled"),
			),
		),
		assignee: v.optional(v.id("adminUsers")),
		area: v.optional(
			v.union(
				v.literal("kitchen"),
				v.literal("front_of_house"),
				v.literal("bar"),
				v.literal("delivery"),
				v.literal("maintenance"),
				v.literal("admin"),
			),
		),
		mine: v.optional(v.boolean()),
		token: v.string(),
	},
	handler: async (ctx, args) => {
		await requireRole(ctx, args.token, KITCHEN_PLUS);
		const actor = args.mine ? await getUserFromToken(ctx, args.token) : null;

		let rows = await ctx.db.query("tickets").order("desc").collect();
		if (args.status) rows = rows.filter((t) => t.status === args.status);
		if (args.assignee) rows = rows.filter((t) => t.assignee === args.assignee);
		if (args.area) rows = rows.filter((t) => t.area === args.area);
		if (args.mine && actor) {
			rows = rows.filter((t) => t.assignee === actor._id || t.reporter === actor._id);
		}
		return rows;
	},
});

export const getTicket = query({
	args: { ticketId: v.id("tickets"), token: v.string() },
	handler: async (ctx, args) => {
		await requireRole(ctx, args.token, KITCHEN_PLUS);
		const ticket = await ctx.db.get(args.ticketId);
		if (!ticket) return null;
		const events = await ctx.db
			.query("ticketEvents")
			.withIndex("by_ticket", (q: any) => q.eq("ticketId", args.ticketId))
			.order("asc")
			.collect();
		return { ticket, events };
	},
});

export const ticketSummary = query({
	args: { token: v.string() },
	handler: async (ctx, args) => {
		await requireRole(ctx, args.token, KITCHEN_PLUS);
		const rows = await ctx.db.query("tickets").collect();
		const counts = { open: 0, in_progress: 0, done: 0, blocked: 0, cancelled: 0 };
		for (const t of rows) counts[t.status as keyof typeof counts]++;
		return counts;
	},
});
