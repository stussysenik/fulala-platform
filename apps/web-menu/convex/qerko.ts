import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { qerkoRail, QerkoNotConfiguredError } from "./lib/qerko";
import { paymentStatusOf } from "./lib/payments";

/**
 * Publish the held order's bill to Qerko so the guest can pay it in their own
 * app. Server-only (reads the rail env); the client calls this when the guest
 * picks the Qerko tender on the reserve pay step. Returns the reference (the
 * idempotency key) and the code/deep-link to show the guest. The UI then waits
 * on the live query — settlement arrives through `/qerko/callback` → markQerkoPaid,
 * which confirms any bound reservation. Never an "I have paid" button.
 */
export const publishBill = mutation({
  args: { orderId: v.id("customerOrders") },
  handler: async (ctx, { orderId }) => {
    const order = await ctx.db.get(orderId);
    if (!order) throw new Error("Order not found");
    const status = await paymentStatusOf(ctx, order);
    if (status === "paid" || status === "refunded") {
      throw new Error("Order is already settled");
    }
    try {
      const bill = await qerkoRail().publishBill({
        orderId,
        total: order.total,
        label: `Fulala ${orderId.slice(-6)}`,
      });
      return bill;
    } catch (e) {
      if (e instanceof QerkoNotConfiguredError) throw e;
      throw new Error(`Could not publish Qerko bill: ${(e as Error).message}`, { cause: e });
    }
  },
});
