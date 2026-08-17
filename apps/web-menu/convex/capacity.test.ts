/**
 * Task 4.3 — red-first.
 *
 * The capacity gate (`assertCapacity`) is the server's own answer to "can we
 * take this?" and it runs at submit (orders.ts:627) BEFORE a daily number is
 * claimed, the order frozen, or any payment captured. One rule is real today:
 * an item the kitchen has switched off cannot be sold. This proves the gate
 * refuses an unavailable item naming it, and — after the 4.2 fix — refuses an
 * item a staff override has forced off even though the mirror still says on.
 */
import { describe, it, expect } from "vitest";
import { ConvexError } from "convex/values";
import { makeFakeDb } from "./_test/fakeDb";
import { assertCapacity } from "./lib/capacity";
import { capacityErrorFrom, type CapacityError } from "../src/lib/domain/capacity";

async function seedItem(
	db: ReturnType<typeof makeFakeDb>,
	doc: { _id: string; name: string; isAvailable?: boolean },
) {
	return db.insert("menuItems", {
		_id: doc._id,
		_creationTime: 0,
		name: doc.name,
		nameLocal: undefined,
		nameChinese: undefined,
		price: 100,
		categoryId: "cat1",
		isAvailable: doc.isAvailable ?? true,
		sortOrder: 1,
		description: undefined,
		imageUrl: undefined,
		quantity: undefined,
		allergenCodes: undefined,
		allergens: undefined,
		dietaryTags: undefined,
		archivedAt: undefined,
	});
}

async function seedOverride(
	db: ReturnType<typeof makeFakeDb>,
	doc: { _id: string; menuItemId: string; available: boolean; clearedAt?: number },
) {
	return db.insert("menuItemOverrides", {
		_id: doc._id,
		_creationTime: 0,
		menuItemId: doc.menuItemId,
		available: doc.available,
		reason: "out",
		userId: "user1",
		createdAt: 0,
		clearedAt: doc.clearedAt,
		clearedBySyncAt: undefined,
	});
}

// assertCapacity takes ctx.db-shaped; the fake db satisfies that surface.
function ctxWith(db: ReturnType<typeof makeFakeDb>) {
	return { db } as any;
}

describe("assertCapacity (task 4.3)", () => {
	it("refuses a mirror-unavailable item naming it before any payment", async () => {
		const db = makeFakeDb({});
		await seedItem(db, { _id: "item1", name: "Svíčková", isAvailable: false });

		let thrown: unknown;
		try {
			await assertCapacity(ctxWith(db), { items: [{ menuItemId: "item1" }] });
		} catch (e) {
			thrown = e;
		}

		expect(thrown).toBeInstanceOf(ConvexError);
		const err: CapacityError | null = capacityErrorFrom(thrown);
		expect(err).not.toBeNull();
		expect(err!.code).toBe("item_unavailable");
		expect(err!.items.map((i) => i.name)).toEqual(["Svíčková"]);
	});

	it("passes when every item is available", async () => {
		const db = makeFakeDb({});
		await seedItem(db, { _id: "item1", name: "Svíčková", isAvailable: true });

		await expect(
			assertCapacity(ctxWith(db), { items: [{ menuItemId: "item1" }] }),
		).resolves.toBeUndefined();
	});

	it("refuses an item a staff override forced OFF — mirror still says on (task 4.2 fix)", async () => {
		const db = makeFakeDb({});
		await seedItem(db, { _id: "item1", name: "Svíčková", isAvailable: true });
		await seedOverride(db, { _id: "ov1", menuItemId: "item1", available: false });

		let thrown: unknown;
		try {
			await assertCapacity(ctxWith(db), { items: [{ menuItemId: "item1" }] });
		} catch (e) {
			thrown = e;
		}

		expect(thrown).toBeInstanceOf(ConvexError);
		const err = capacityErrorFrom(thrown);
		expect(err).not.toBeNull();
		expect(err!.items.map((i) => i.name)).toEqual(["Svíčková"]);
	});

	it("does NOT refuse when the override forcing off has been cleared", async () => {
		const db = makeFakeDb({});
		await seedItem(db, { _id: "item1", name: "Svíčková", isAvailable: true });
		await seedOverride(db, { _id: "ov1", menuItemId: "item1", available: false, clearedAt: 5 });

		await expect(
			assertCapacity(ctxWith(db), { items: [{ menuItemId: "item1" }] }),
		).resolves.toBeUndefined();
	});
});
