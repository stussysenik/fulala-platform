import { internalMutation, mutation } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { v } from "convex/values";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { paidSummary, refundedSummary } from "../src/lib/domain/ledger";
import { appendLedgerEvent } from "./orderLedger";
import { requireRole, MANAGER_PLUS } from "./auth";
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

    // Reserve-and-prepay seam: a paid, reservation-bound order confirms its
    // holding in the SAME transaction, so settlement and confirmation never
    // diverge. Runs in this tx (ctx.runMutation internal), so a thrown
    // confirm rolls the whole settlement back. Unbound orders (every other
    // path) skip it — boundReservationId is their only marker.
    if (order.boundReservationId) {
      await ctx.runMutation(internal.reservations.confirmReservation, {
        reservationId: order.boundReservationId,
      });
    }

    // Receipt is a consequence of payment, never a source of truth — a down
    // printer must not fail a settled order. Best-effort. Generation
    // `rc:<paymentIntentId>` mirrors the payment row's reference, so a replayed
    // webhook finds the job already queued (idempotent).
    try {
      await ctx.runMutation(api.print.enqueuePrintJob, {
        orderId,
        jobType: "receipt",
        generation: `rc:${paymentIntentId}`,
      });
    } catch {
      // Recoverable from the board via the re-print affordance (Day 4).
    }
  },
});

/**
 * Settle an order as paid via Qerko — called only from the signature-verified
 * `/qerko/callback` route. Mirrors `markPaid` for the Czech dine-in app: the
 * amount is the stored order total (server-derived), the rail reference is the
 * idempotency key, and a reservation-bound order confirms its holding in the
 * same tx. Idempotent: a replayed callback finds its `orderPayments` row and
 * writes nothing. The tip (if any) is folded into the payment record, not the
 * order total — revenue reconciliation excludes it.
 */
export const markQerkoPaid = internalMutation({
  args: {
    orderId: v.id("customerOrders"),
    reference: v.string(), // Qerko payment id — idempotency key
    tip: v.optional(v.number()), // minor units; 0 if absent
  },
  handler: async (ctx, { orderId, reference, tip }) => {
    const order = await ctx.db.get(orderId);
    if (!order) throw new Error("Order not found");
    if ((await paymentStatusOf(ctx, order)) === "paid") return; // idempotent

    const now = Date.now();
    const amount = Math.round(order.total * 100); // minor units, parity with card
    await ctx.db.patch(orderId, {
      paymentMethod: "qerko",
      amountPaid: amount,
      paidAt: now,
      updatedAt: now,
    });
    await recordPayment(ctx, {
      orderId,
      tender: "qerko",
      amount,
      reference,
      actor: "webhook",
      at: now,
    });
    if (tip && tip > 0) {
      await recordPayment(ctx, {
        orderId,
        tender: "qerko",
        amount: tip,
        reference: `${reference}:tip`,
        actor: "webhook",
        at: now,
      });
    }
    await appendLedgerEvent(ctx, {
      orderId,
      action: "paid",
      summary: paidSummary(order.total, "qerko"),
      payload: { reference, method: "qerko", amount, tip: tip ?? 0 },
    });

    // Reserve-and-prepay seam (shared with markPaid): a paid, reservation-bound
    // order confirms its holding in the SAME transaction.
    if (order.boundReservationId) {
      await ctx.runMutation(internal.reservations.confirmReservation, {
        reservationId: order.boundReservationId,
      });
    }

    // Receipt is a consequence of payment — best-effort, must not fail
    // settlement. Generation `rc:<reference>` mirrors the payment row.
    try {
      await ctx.runMutation(api.print.enqueuePrintJob, {
        orderId,
        jobType: "receipt",
        generation: `rc:${reference}`,
      });
    } catch {
      // Recoverable from the board via the re-print affordance (Day 4).
    }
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

    // Receipt is a consequence of payment — best-effort, must not fail
    // settlement. Generation `rc:cash:<orderId>` mirrors the payment row's
    // reference, so a double-tap on the till dedupes to one receipt job.
    try {
      await ctx.runMutation(api.print.enqueuePrintJob, {
        orderId,
        jobType: "receipt",
        generation: `rc:cash:${orderId}`,
      });
    } catch {
      // Recoverable from the board via the re-print affordance (Day 4).
    }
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
