/**
 * Task 5.4 — red-first.
 *
 * The local override flow end to end, driven against the REAL handlers under a
 * recording fake db:
 *   1. an available item is sellable;
 *   2. a waiter overrides it OFF — it becomes unsellable on the same request;
 *   3. the next sync reports it available — the override is auto-cleared, the
 *      item is sellable again, and BOTH the override and the clearing are
 *      audited (who/why on the override row; a sync-log entry for the clear).
 */
import { describe, it, expect, beforeEach } from "vitest";
import { makeFakeDb, callMutation, type Row } from "./_test/fakeDb";
import { overrideAvailability } from "./menuItems";
import { availableItems } from "./menuItems";
import { applyMenuSync } from "./menuItems";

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

function session(userId: string, token: string): Row {
	return { _id: `s_${token}`, userId, token, expiresAt: Date.now() + 1_000_000 };
}

/** A minimal, schema-valid available menu item payload for applyMenuSync. */
function svickova() {
	return {
		name: "Svíčková",
		price: 180,
		categoryId: "cat1",
		isAvailable: true,
		sortOrder: 1,
	};
}

describe("local override flow (task 5.4)", () => {
	let db: ReturnType<typeof makeFakeDb>;
	let ctx: { db: ReturnType<typeof makeFakeDb> };

	beforeEach(() => {
		db = makeFakeDb({
			adminUsers: [WAITER],
			adminSessions: [session(WAITER._id, "wtr")],
			menuItems: [],
			menuItemOverrides: [],
			menuSyncLog: [],
		});
		ctx = { db };
	});

	it("override makes an available item unsellable; next sync reporting available clears it; both audited", async () => {
		// Seed the item directly so we control its _id.
		const itemId = await db.insert("menuItems", {
			_id: "item1",
			_creationTime: 0,
			name: "Svíčková",
			nameLocal: undefined,
			nameChinese: undefined,
			price: 180,
			categoryId: "cat1",
			isAvailable: true,
			sortOrder: 1,
			description: undefined,
			imageUrl: undefined,
			quantity: undefined,
			allergenCodes: undefined,
			allergens: undefined,
			dietaryTags: undefined,
			archivedAt: undefined,
		});

		// 1. Sellable before any override.
		const before = await callMutation<any, Row[]>(availableItems, ctx, {});
		expect(before.map((i: Row) => i._id)).toEqual(["item1"]);

		// 2. Waiter forces it OFF. Audited: the override row records who + why.
		await callMutation(overrideAvailability, ctx, {
			token: "wtr",
			itemId,
			available: false,
			reason: "out of beef",
		});

		const afterOverride = await callMutation<any, Row[]>(availableItems, ctx, {});
		expect(afterOverride.map((i: Row) => i._id)).toEqual([]); // unsellable now

		const overrideRows = db.inserts.filter((i) => i.table === "menuItemOverrides");
		expect(overrideRows).toHaveLength(1);
		expect(overrideRows[0].doc.userId).toBe("u_waiter");
		expect(overrideRows[0].doc.reason).toBe("out of beef");
		expect(overrideRows[0].doc.available).toBe(false);

		// 3. Next sync reports it available → override auto-cleared.
		await callMutation(applyMenuSync, ctx, { items: [svickova()] });

		// The override row is patched with clearedAt (the audit of the clearing).
		const overridePatches = db.patches.filter((p) => p.id === overrideRows[0].doc._id);
		expect(overridePatches).toHaveLength(1);
		expect(overridePatches[0].updates.clearedAt).toBeDefined();
		expect(overridePatches[0].updates.clearedBySyncAt).toBeDefined();

		// A sync-log entry records the auto-clear (audit of the clearing event).
		const syncLogs = db.inserts.filter((i) => i.table === "menuSyncLog");
		expect(syncLogs).toHaveLength(1);
		expect(syncLogs[0].doc.error).toContain("auto-cleared overrides for: Svíčková");

		// And the item is sellable again.
		const afterSync = await callMutation<any, Row[]>(availableItems, ctx, {});
		expect(afterSync.map((i: Row) => i._id)).toEqual(["item1"]);
	});
});
