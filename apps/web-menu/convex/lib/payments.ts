import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import {
  derivePaymentStatus,
  type PaymentStatus,
} from "../../src/lib/domain/orderPayments";

/**
 * Payment status, read from the settlement rows and nowhere else.
 *
 * The `paymentStatus` column on `customerOrders` is legacy: it is no longer
 * written and no code path reads it (the one exception is
 * `migrations:backfillOrderPayments`, which mines it to create the rows in the
 * first place). Every question about whether an order is paid is answered by
 * folding `orderPayments` against the order total, so the answer cannot drift
 * from the money that actually moved.
 */
export async function paymentStatusOf(
  ctx: QueryCtx | MutationCtx,
  order: Doc<"customerOrders">
): Promise<PaymentStatus> {
  const rows = await ctx.db
    .query("orderPayments")
    .withIndex("by_order", (q) => q.eq("orderId", order._id))
    .collect();
  // The order total is major units (CZK); settlement rows are minor (haléř).
  return derivePaymentStatus(rows, Math.round(order.total * 100));
}

/** An order document with its derived status stamped over the legacy column. */
export async function withPaymentStatus(
  ctx: QueryCtx | MutationCtx,
  order: Doc<"customerOrders">
): Promise<Omit<Doc<"customerOrders">, "paymentStatus"> & { paymentStatus: PaymentStatus }> {
  return { ...order, paymentStatus: await paymentStatusOf(ctx, order) };
}
