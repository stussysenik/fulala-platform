/**
 * Tax accounting — the query that turns settled orders + payments into the VAT
 * breakdown the accountant files. Read-only: it maps existing `customerOrders`
 * (subtotal/tax/total, the stored inclusive-VAT triple) and their signed
 * `orderPayments` into the pure `computeTaxReport` core. No writes, no new tables.
 *
 * Range is Prague dayKeys, inclusive. Cancelled orders are excluded; refunds are
 * isolated by the core. Mirrors the read-then-filter shape of `orderAnalytics`
 * (recentHistory) — an admin report query, not a hot path.
 */
import { query } from "./_generated/server";
import { v } from "convex/values";
import { computeTaxReport, type TaxOrder, type TaxPayment } from "../src/lib/domain/tax/report";

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

export const taxReport = query({
  args: { from: v.string(), to: v.string() },
  handler: async (ctx, args) => {
    if (!DAY_KEY.test(args.from) || !DAY_KEY.test(args.to)) {
      throw new Error("taxReport: 'from' and 'to' must be YYYY-MM-DD Prague dayKeys");
    }
    if (args.from > args.to) {
      throw new Error(`taxReport: 'from' (${args.from}) must not be after 'to' (${args.to})`);
    }

    const all = await ctx.db.query("customerOrders").collect();
    const orders: TaxOrder[] = [];
    const payments: TaxPayment[] = [];

    for (const o of all) {
      if (o.status === "cancelled") continue;
      if (o.paidAt == null) continue;
      const dayKey = o.dayKey;
      if (!dayKey || dayKey < args.from || dayKey > args.to) continue;

      orders.push({
        orderId: o._id,
        orderType: o.orderType,
        subtotal: o.subtotal,
        tax: o.tax,
        total: o.total,
        status: o.status,
        paidAt: o.paidAt,
        refundedAt: o.refundedAt ?? null,
        dayKey,
      });

      const pays = await ctx.db
        .query("orderPayments")
        .withIndex("by_order", (q) => q.eq("orderId", o._id))
        .collect();
      for (const p of pays) {
        payments.push({ orderId: p._id, tender: p.tender, amount: p.amount, at: p.at });
      }
    }

    return computeTaxReport({ orders, payments, period: { from: args.from, to: args.to } });
  },
});
