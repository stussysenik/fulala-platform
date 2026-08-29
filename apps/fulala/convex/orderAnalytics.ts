import { query } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { computeTrends, type OrderJourney } from "../src/lib/domain/servingTrends";
import { formatOrderNumber } from "../src/lib/domain/orderNumber";
import { pragueDayKey, pragueHour } from "./lib/ids";

/** Pull an order's stage timestamps out of its ledger events. */
async function stageTimes(
  ctx: { db: any },
  orderId: Id<"customerOrders">,
): Promise<{ submittedAt: number | null; readyAt: number | null; servedAt: number | null }> {
  const events = await ctx.db
    .query("orderLedger")
    .withIndex("by_order", (q: any) => q.eq("orderId", orderId))
    .collect();
  let submittedAt: number | null = null;
  let readyAt: number | null = null;
  let servedAt: number | null = null;
  for (const e of events as Doc<"orderLedger">[]) {
    if (e.action === "submitted") submittedAt = e.at;
    else if (e.action === "kds_advanced") {
      const to = (e.payload as { to?: string } | null)?.to;
      if (to === "ready") readyAt = e.at;
      else if (to === "served") servedAt = e.at;
    }
  }
  return { submittedAt, readyAt, servedAt };
}

function humanNumber(o: Doc<"customerOrders">): string {
  if (o.dailyNumber == null) return "—";
  return formatOrderNumber(
    {
      dailyNumber: o.dailyNumber,
      dayKey: o.dayKey ?? undefined,
      source: o.source,
      channel: o.channel,
    },
    "sourced",
  );
}

/**
 * One-dashboard serving trends for a Prague day (defaults to today): throughput,
 * peak hour, top items, and kitchen speed (prep + handoff durations). Joins each
 * day's orders with their tamper-evident ledger stage timestamps, then runs the
 * pure `computeTrends` aggregator.
 */
export const dailyTrends = query({
  args: { dayKey: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const dayKey = args.dayKey ?? pragueDayKey();
    const orders = await ctx.db
      .query("customerOrders")
      .withIndex("by_day", (q) => q.eq("dayKey", dayKey))
      .collect();

    const journeys: OrderJourney[] = [];
    for (const o of orders) {
      const { submittedAt, readyAt, servedAt } = await stageTimes(ctx, o._id);
      journeys.push({
        orderId: o._id,
        orderNumber: humanNumber(o),
        items: o.items.map((i) => ({ name: i.name, quantity: i.quantity })),
        total: o.total,
        submittedAt,
        submittedHour: submittedAt !== null ? pragueHour(submittedAt) : null,
        readyAt,
        servedAt,
      });
    }

    return { dayKey, summary: computeTrends(journeys) };
  },
});

/**
 * Rolling history — the most recent orders across all days, newest first, in a
 * compact row shape the admin list renders (and expands to a provenance chip).
 * Bounded by `limit` (default 100) so the list stays cheap.
 */
export const recentHistory = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 100;
    const orders = await ctx.db.query("customerOrders").collect();
    return orders
      .filter((o) => o.dailyNumber != null) // submitted/handled orders only
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit)
      .map((o) => ({
        _id: o._id,
        orderNumber: humanNumber(o),
        dayKey: o.dayKey ?? null,
        status: o.status,
        kdsStatus: o.kdsStatus ?? null,
        itemCount: o.items.reduce((n, i) => n + i.quantity, 0),
        total: o.total,
        tableNumber: o.tableNumber ?? null,
        source: o.source ?? "qr",
        createdAt: o.createdAt,
      }));
  },
});
