import { describe, it, expect, beforeEach } from "vitest";
import {
	createTicket,
	changeStatus,
	assignTicket,
	commentOnTicket,
	listTickets,
	ticketSummary,
} from "./tickets";
import { makeFakeDb, callMutation, type Row } from "./_test/fakeDb";

/**
 * Engineering ticketing (openspec engineering-ticketing). Drives the REAL mutation
 * + query handlers under a recording fake db — real role gates (via a seeded
 * adminSession + adminUser), real status-transition enforcement, real append-only
 * event writes — so the ticketing rules are proven against the production handlers.
 */

const MANAGER: Row = {
	_id: "u_manager",
	email: "manager@fulala.test",
	passwordHash: "x",
	name: "Manager",
	role: "manager",
	isActive: true,
	createdAt: 1,
	updatedAt: 1,
};
const WAITER: Row = {
	_id: "u_waiter",
	email: "waiter@fulala.test",
	passwordHash: "x",
	name: "Waiter",
	role: "waiter",
	isActive: true,
	createdAt: 1,
	updatedAt: 1,
};
const KITCHEN: Row = {
	_id: "u_kitchen",
	email: "kitchen@fulala.test",
	passwordHash: "x",
	name: "Kitchen",
	role: "kitchen",
	isActive: true,
	createdAt: 1,
	updatedAt: 1,
};

function session(userId: string, token: string): Row {
	return { _id: `s_${token}`, userId, token, expiresAt: Date.now() + 1_000_000 };
}

function eventTypes(db: ReturnType<typeof makeFakeDb>): string[] {
	return db.inserts
		.filter((i) => i.table === "ticketEvents")
		.map((i) => (i.doc as unknown as { type: string }).type);
}

describe("ticketing mutations", () => {
	let db: ReturnType<typeof makeFakeDb>;
	let ctx: { db: ReturnType<typeof makeFakeDb> };

	beforeEach(() => {
		db = makeFakeDb({
			adminUsers: [MANAGER, WAITER, KITCHEN],
			adminSessions: [session(MANAGER._id, "mgr"), session(WAITER._id, "wtr"), session(KITCHEN._id, "kit")],
			tickets: [],
			ticketEvents: [],
		});
		ctx = { db };
	});

	it("createTicket writes an open ticket + a `created` event (waiter)", async () => {
		const id = await callMutation(
			createTicket,
			ctx,
			{ title: "Fix ice machine", description: "Not freezing", priority: "high", area: "kitchen", token: "wtr" },
		);
		const ticket = await db.get(id as string);
		expect(ticket?.status).toBe("open");
		expect(ticket?.reporter).toBe(WAITER._id);
		expect(eventTypes(db)).toEqual(["created"]);
	});

	it("a legal status change writes a `status_changed` event with from/to", async () => {
		const id = await callMutation(
			createTicket,
			ctx,
			{ title: "Deep clean hood", description: "", priority: "medium", area: "kitchen", token: "wtr" },
		);
		await callMutation(changeStatus, ctx, { ticketId: id as string, to: "in_progress", token: "mgr" });
		await callMutation(changeStatus, ctx, { ticketId: id as string, to: "done", token: "mgr" });
		const types = eventTypes(db);
		expect(types).toEqual(["created", "status_changed", "status_changed"]);
		const evs = db.inserts.filter((i) => i.table === "ticketEvents") as unknown as { doc: { type: string; fromStatus?: string; toStatus?: string } }[];
		expect(evs[1].doc).toMatchObject({ type: "status_changed", fromStatus: "open", toStatus: "in_progress" });
		expect(evs[2].doc).toMatchObject({ type: "status_changed", fromStatus: "in_progress", toStatus: "done" });
	});

	it("an illegal transition throws and writes NO event", async () => {
		const id = await callMutation(
			createTicket,
			ctx,
			{ title: "Restock napkins", description: "", priority: "low", area: "front_of_house", token: "wtr" },
		);
		await expect(
			callMutation(changeStatus, ctx, { ticketId: id as string, to: "done", token: "mgr" }),
		).rejects.toThrow();
		// Only the `created` event — the illegal move wrote nothing.
		expect(eventTypes(db)).toEqual(["created"]);
	});

	it("commentOnTicket writes a `commented` event", async () => {
		const id = await callMutation(
			createTicket,
			ctx,
			{ title: "Menu change", description: "", priority: "medium", area: "admin", token: "wtr" },
		);
		await callMutation(commentOnTicket, ctx, { ticketId: id as string, body: "Check with chef", token: "wtr" });
		const ev = db.inserts.filter((i) => i.table === "ticketEvents") as unknown as { doc: { type: string; comment?: string } }[];
		expect(ev[ev.length - 1].doc).toMatchObject({ type: "commented", comment: "Check with chef" });
	});

	it("assignTicket requires a manager and writes an `assigned` event", async () => {
		const id = await callMutation(
			createTicket,
			ctx,
			{ title: "Plumbing", description: "", priority: "urgent", area: "maintenance", token: "wtr" },
		);
		await callMutation(assignTicket, ctx, { ticketId: id as string, assignee: KITCHEN._id, token: "mgr" });
		const ticket = await db.get(id as string);
		expect(ticket?.assignee).toBe(KITCHEN._id);
		expect(eventTypes(db)).toContain("assigned");
	});

	it("a non-manager cannot create a ticket (role gate)", async () => {
		await expect(
			callMutation(createTicket, ctx, { title: "X", description: "", priority: "low", area: "admin", token: "kit" }),
		).rejects.toThrow();
	});
});

describe("ticketing queries", () => {
	let db: ReturnType<typeof makeFakeDb>;
	let ctx: { db: ReturnType<typeof makeFakeDb> };

	beforeEach(() => {
		db = makeFakeDb({
			adminUsers: [MANAGER, WAITER, KITCHEN],
			adminSessions: [session(MANAGER._id, "mgr"), session(WAITER._id, "wtr"), session(KITCHEN._id, "kit")],
			tickets: [
				{ _id: "t1", title: "A", description: "", status: "open", priority: "low", area: "kitchen", assignee: null, reporter: WAITER._id, createdAt: 300, updatedAt: 300 },
				{ _id: "t2", title: "B", description: "", status: "in_progress", priority: "high", area: "kitchen", assignee: KITCHEN._id, reporter: MANAGER._id, createdAt: 200, updatedAt: 200 },
				{ _id: "t3", title: "C", description: "", status: "done", priority: "medium", area: "bar", assignee: null, reporter: WAITER._id, createdAt: 100, updatedAt: 100 },
			],
			ticketEvents: [],
		});
		ctx = { db };
	});

	it("listTickets filters by status and returns newest-first", async () => {
		const rows = await callMutation<
			{ status?: string; assignee?: string; area?: string; mine?: boolean; token: string },
			Row[]
		>(listTickets, ctx, { status: "open", token: "kit" });
		expect(rows.map((r) => r._id)).toEqual(["t1"]);
		const all = await callMutation<
			{ status?: string; assignee?: string; area?: string; mine?: boolean; token: string },
			Row[]
		>(listTickets, ctx, { token: "kit" });
		expect(all.map((r) => r._id)).toEqual(["t1", "t2", "t3"]);
	});

	it("ticketSummary counts by status", async () => {
		const s = await callMutation<
			{ token: string },
			{ open: number; in_progress: number; done: number; blocked: number; cancelled: number }
		>(ticketSummary, ctx, { token: "kit" });
		expect(s).toEqual({ open: 1, in_progress: 1, done: 1, blocked: 0, cancelled: 0 });
	});
});
