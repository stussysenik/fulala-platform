import { internalMutation, mutation } from "./_generated/server";
import { v } from "convex/values";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { paidSummary, refundedSummary } from "../src/lib/domain/ledger";
import { appendLedgerEvent } from "./orderLedger";
import { requireRole, MANAGER_PLUS, WAITER_PLUS } from "./auth";
import { isDuplicateReference, type Tender } from "../src/lib/domain/orderPayments";
import { paymentStatusOf } from "./lib/payments";

/**
 * Append one settlement row, deduped on the rail's own reference.
 *
 * This is the record of what actually happened at the till, and the only record
 * of it: `paymentStatus` is a fold over these rows (`paymentStatusOf`) computed
 * at read time, so the order document carries no payment flag to drift from the
 * money. Convex has no unique constraint, so the gate is a `by_reference` read
 * — a redelivered Stripe `payment_intent.succeeded` finds its own row and
 * writes nothing. Returns false when it deduped.
 */
async function recordPayment(
  ctx: MutationCtx,
  row: {
    orderId: Id<"customerOrders">;
    tender: Tender;
    amount: number; // minor units; negative for a refund
    reference: string;
    actor: string;
    at: number;
  }
): Promise<boolean> {
  const existing = await ctx.db
    .query("orderPayments")
    .withIndex("by_reference", (q) => q.eq("reference", row.reference))
    .collect();
  if (isDuplicateReference(existing, row.reference)) return false;
  await ctx.db.insert("orderPayments", row);
  return true;
}

/**
 * Payment state transitions. The Stripe paths (`markProcessing`, `markPaid`)
 * and the refund settlement (`markRefunded`) are INTERNAL — only the Stripe
 * action and the signature-verified webhook may call them, never the client.
 * The webhook is the single source of truth for card "paid"; `markRefunded` is
 * the single source of truth for "refunded". The one exception is
 * `markCashPaid`: a manager+ guarded mutation for the pay-at-counter path,
 * which has no PaymentIntent to verify.
 */

/**
 * Record the in-flight PaymentIntent against the order (the client is paying).
 * The intent id is the audit handle and nothing more — no money has settled, so
 * there is no row to write and the derived status stays `unpaid` until the
 * webhook lands.
 */
export const markProcessing = internalMutation({
  args: { orderId: v.id("customerOrders"), paymentIntentId: v.string() },
  handler: async (ctx, { orderId, paymentIntentId }) => {
    const order = await ctx.db.get(orderId);
    if (!order) throw new Error("Order not found");
    // A settled order is not re-attached to a new intent.
    if ((await paymentStatusOf(ctx, order)) === "paid") return;
    await ctx.db.patch(orderId, { paymentIntentId, updatedAt: Date.now() });
  },
});

/**
 * Settle an order as paid — called only from the signature-verified Stripe
 * webhook. Idempotent: a re-delivered `payment_intent.succeeded` is a no-op, so
 * the ledger never gets a duplicate "paid" event.
 */
export const markPaid = internalMutation({
  args: {
    orderId: v.id("customerOrders"),
    paymentIntentId: v.string(),
    amount: v.number(), // minor units (haléř) from Stripe
  },
  handler: async (ctx, { orderId, paymentIntentId, amount }) => {
    const order = await ctx.db.get(orderId);
    if (!order) throw new Error("Order not found");
    if ((await paymentStatusOf(ctx, order)) === "paid") return; // idempotent

    const now = Date.now();
    await ctx.db.patch(orderId, {
      paymentMethod: "card",
      paymentIntentId,
      amountPaid: amount,
      paidAt: now,
      updatedAt: now,
    });
    await recordPayment(ctx, {
      orderId,
      tender: "stripe",
      amount,
      reference: paymentIntentId,
      actor: "webhook",
      at: now,
    });
    await appendLedgerEvent(ctx, {
      orderId,
      action: "paid",
      summary: paidSummary(Math.round(amount / 100), "card"),
      payload: { paymentIntentId, amount, method: "card" },
    });
  },
});

/**
 * Pay-at-counter settlement — the cash path. A manager/owner marks an order
 * paid with no Stripe PaymentIntent; the amount is the stored order total
 * (server-derived, never client-named). Idempotent: re-settling an already-paid
 * order is a no-op, so the ledger never doubles up. A refunded order can't be
 * re-settled.
 */
export const markCashPaid = mutation({
  args: { token: v.optional(v.string()), orderId: v.id("customerOrders") },
  handler: async (ctx, { token, orderId }) => {
    await requireRole(ctx, token, MANAGER_PLUS);
    const order = await ctx.db.get(orderId);
    if (!order) throw new Error("Order not found");
    const settled = await paymentStatusOf(ctx, order);
    if (settled === "paid") return; // already settled — idempotent
    if (settled === "refunded")
      throw new Error("Order was refunded — cannot mark paid");

    const now = Date.now();
    const amount = Math.round(order.total * 100); // minor units, parity with card
    await ctx.db.patch(orderId, {
      paymentMethod: "cash",
      payContext: "counter",
      amountPaid: amount,
      paidAt: now,
      updatedAt: now,
    });
    // Cash has no rail reference, so the order id is the reference: one counter
    // settlement per order, and a double-tap on the till dedupes to one row.
    await recordPayment(ctx, {
      orderId,
      tender: "cash",
      amount,
      reference: `cash:${orderId}`,
      actor: "counter",
      at: now,
    });
    await appendLedgerEvent(ctx, {
      orderId,
      action: "paid",
      summary: paidSummary(Math.round(order.total), "cash"),
      payload: { method: "cash", amount },
    });
  },
});

/**
 * Settle an order as refunded — called only from the `refundOrder` action,
 * after the Stripe refund (card) or the cash hand-back is decided. Idempotent:
 * a second refund attempt on an already-refunded order is a no-op, so the
 * ledger never gets a duplicate "refunded" event. This is the single source of
 * truth for "refunded", mirroring webhook→`markPaid`.
 */
export const markRefunded = internalMutation({
  args: {
    orderId: v.id("customerOrders"),
    amount: v.number(), // minor units refunded
    reason: v.string(),
    refundId: v.optional(v.string()), // Stripe refund id (absent for cash)
  },
  handler: async (ctx, { orderId, amount, reason, refundId }) => {
    const order = await ctx.db.get(orderId);
    if (!order) throw new Error("Order not found");
    if ((await paymentStatusOf(ctx, order)) === "refunded") return; // idempotent

    const now = Date.now();
    await ctx.db.patch(orderId, {
      refundedAt: now,
      updatedAt: now,
    });
    // Money going back is a signed row against the same order — the fold reads
    // the sign and reports `refunded`, so nothing has to remember a flag.
    await recordPayment(ctx, {
      orderId,
      tender: order.paymentMethod === "cash" ? "cash" : "stripe",
      amount: -Math.abs(amount),
      reference: refundId ?? `refund:${orderId}`,
      actor: refundId ? "webhook" : "counter",
      at: now,
    });
    await appendLedgerEvent(ctx, {
      orderId,
      action: "refunded",
      summary: refundedSummary(Math.round(amount / 100), reason),
      payload: { amount, reason, refundId: refundId ?? null },
    });
  },
});

/**
 * Test-mode payment — settles an order as paid WITHOUT going through Stripe.
 * For local development and QA only: it records a `stripe` tender row with a
 * `test:` reference prefix so test settlements are never confused with real
 * money. The order total is server-derived (never client-named), and the
 * ledger event is marked as a test. No role gate: a guest on a dev/staging
 * site with no Stripe key uses this to exercise the full pay flow.
 *
 * Guard: only works when STRIPE_SECRET_KEY is NOT set on the deployment.
 * In production with live keys, this throws — real money goes through the
 * webhook path (`markPaid`), never here.
 */
export const testPay = mutation({
  args: { orderId: v.id("customerOrders") },
  handler: async (ctx, { orderId }) => {
    // Safety interlock: never allow test payments where real money is live.
    if (process.env.STRIPE_SECRET_KEY) {
      throw new Error("Test payments are disabled — STRIPE_SECRET_KEY is set.");
    }
    const order = await ctx.db.get(orderId);
    if (!order) throw new Error("Order not found");
    const settled = await paymentStatusOf(ctx, order);
    if (settled === "paid") return; // idempotent
    if (settled === "refunded")
      throw new Error("Order was refunded — cannot mark paid");

    const now = Date.now();
    const amount = Math.round(order.total * 100);
    await ctx.db.patch(orderId, {
      paymentMethod: "card",
      paymentIntentId: `test_pi_${orderId}`,
      amountPaid: amount,
      paidAt: now,
      updatedAt: now,
    });
    await recordPayment(ctx, {
      orderId,
      tender: "stripe",
      amount,
      reference: `test:${orderId}:${now}`,
      actor: "test-mode",
      at: now,
    });
    await appendLedgerEvent(ctx, {
      orderId,
      action: "paid",
      summary: paidSummary(Math.round(order.total), "test"),
      payload: { method: "test", amount, test: true },
    });
  },
});
