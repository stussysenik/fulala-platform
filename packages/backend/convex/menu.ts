/**
 * Menu — the guest-facing read (`list`) and the builder-facing writes. The read
 * returns categories with their available items nested, which is exactly the
 * shape the menu browser and TV display render; ordering is server-defined via
 * the `by_sort`/`by_category` indexes so clients never sort money-bearing data.
 */
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const list = query({
  args: { includeUnavailable: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const categories = await ctx.db
      .query("categories")
      .withIndex("by_sort")
      .collect();
    const active = categories.filter((c) => c.isActive);
    return Promise.all(
      active.map(async (category) => {
        const items = await ctx.db
          .query("menuItems")
          .withIndex("by_category", (q) => q.eq("categoryId", category._id))
          .collect();
        return {
          ...category,
          items: items.filter((i) => args.includeUnavailable || i.isAvailable),
        };
      }),
    );
  },
});

export const getItem = query({
  args: { menuItemId: v.id("menuItems") },
  handler: async (ctx, args) => ctx.db.get(args.menuItemId),
});

export const createCategory = mutation({
  args: {
    slug: v.string(),
    name: v.object({ cs: v.string(), en: v.string(), zh: v.optional(v.string()) }),
    sortOrder: v.number(),
  },
  handler: async (ctx, args) =>
    ctx.db.insert("categories", { ...args, isActive: true }),
});

export const setItemAvailability = mutation({
  args: { menuItemId: v.id("menuItems"), isAvailable: v.boolean() },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.menuItemId, { isAvailable: args.isAvailable });
  },
});
