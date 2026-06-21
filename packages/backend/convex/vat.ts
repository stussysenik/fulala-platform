/**
 * VAT config — the public read + the owner-only write of the singleton rate.
 * Everything else reads VAT through {@link getVat} in helpers; this is the only
 * place the rate is mutated.
 */
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getVat } from "./helpers";

export const getConfig = query({
  args: {},
  handler: async (ctx) => getVat(ctx),
});

export const setRate = mutation({
  args: {
    rateBps: v.number(),
    mode: v.union(v.literal("inclusive"), v.literal("exclusive")),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query("vatConfig")
      .withIndex("by_key", (q) => q.eq("key", "singleton"))
      .unique();
    if (row) {
      await ctx.db.patch(row._id, { rateBps: args.rateBps, mode: args.mode });
    } else {
      await ctx.db.insert("vatConfig", {
        key: "singleton",
        rateBps: args.rateBps,
        mode: args.mode,
      });
    }
  },
});
