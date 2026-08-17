import { ConvexError } from "convex/values";
import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import {
  checkAvailability,
  type CatalogueEntry,
} from "../../src/lib/domain/capacity";

/**
 * The capacity gate — the server's own answer to "can we take this?", asked
 * before an order is written and never delegated to the client.
 *
 * One rule is real today and it is the one every order type shares: an item the
 * kitchen has switched off cannot be sold, whoever is ordering it and however it
 * leaves the building. The rules that differ by type — pickup slot capacity for
 * `preorder`, freezer stock for `retail`, delivery radius for `delivery` — do
 * not exist yet in any table, so there is nothing to dispatch on. They land here
 * beside this call, each with the change that opens its type; the order row is
 * passed whole so its `orderType` is already in hand when they do.
 *
 * Throws a `ConvexError` carrying the refused items so the guest surface can
 * name the line in the guest's language instead of showing a generic failure.
 */
export async function assertCapacity(
	ctx: QueryCtx | MutationCtx,
	order: { items: readonly { menuItemId: string }[] }
): Promise<void> {
	const ids = [...new Set(order.items.map((i) => i.menuItemId))];
	const catalogue = new Map<string, CatalogueEntry>();
	for (const id of ids) {
		const doc = await ctx.db.get(id as Id<"menuItems">);
		// A line the menu no longer knows is pricing's refusal, not capacity's.
		if (!doc || !("isAvailable" in doc)) continue;
		// The mirror's isAvailable is the base; a staff override can only force
		// an item OFF (never re-enable a mirror-off item). One active override
		// forcing it off wins — this keeps the submit gate in lockstep with the
		// availableItems query the guest menu reads, so a waiter 86'd item the
		// kitchen is out of cannot be sold.
		const activeOverride = await ctx.db
			.query("menuItemOverrides")
			.withIndex("by_item", (q) => q.eq("menuItemId", id as Id<"menuItems">))
			.collect()
			.then((rows) => rows.find((o) => o.clearedAt === undefined && o.available === false));
		catalogue.set(id, {
			menuItemId: id,
			name: doc.name,
			nameLocal: doc.nameLocal,
			nameChinese: doc.nameChinese,
			isAvailable: doc.isAvailable && activeOverride === undefined,
		});
	}

	const result = checkAvailability(order.items, catalogue);
	if (!result.ok) throw new ConvexError(result.error);
}
