/**
 * Stats — O(1) read of the daily rollup. The KDS stats strip subscribes here;
 * because the numbers are patched into `dailyStats` inside the transition
 * mutations, this never re-scans the orders table per change (fixes F6).
 */
import { v } from "convex/values";
import { query } from "./_generated/server";
import { todayKey } from "./helpers";

export const getStats = query({
  args: { dayKey: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const dayKey = args.dayKey ?? todayKey();
    const row = await ctx.db
      .query("dailyStats")
      .withIndex("by_day", (q) => q.eq("dayKey", dayKey))
      .unique();
    return (
      row ?? { dayKey, orderCount: 0, grossTotal: 0, taxTotal: 0 }
    );
  },
});
