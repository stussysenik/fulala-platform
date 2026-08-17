import { query } from "./_generated/server";
import { v } from "convex/values";
import {
  generateCalendarMonths,
  filterByQuery,
  buildDaySummary,
  type BlackboxDayData,
} from "../src/lib/domain/blackboxCalendar";
import { pragueDayKey } from "./lib/ids";

/**
 * Historical Blackbox Calendar Overview starting from February 2026.
 * Summarizes operational history per day and supports rich string query analytics.
 */
export const getCalendarOverview = query({
  args: {
    startDayKey: v.optional(v.string()),
    endDayKey: v.optional(v.string()),
    query: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const start = args.startDayKey ?? "2026-02-01";
    const end = args.endDayKey ?? pragueDayKey();

    // 1. Generate month boundaries
    const months = generateCalendarMonths(start, end);

    // 2. Query all customer orders
    const orders = await ctx.db.query("customerOrders").collect();

    // 3. Query all snapshots
    const snapshots = await ctx.db.query("dailySnapshots").collect();
    const snapshotDates = new Set(snapshots.map((s) => s.date));

    // 4. Query gallery items
    const galleryItems = await ctx.db.query("galleryItems").collect();

    // 5. Build summary for each day in range
    const allDayKeys = months.flatMap((m) => m.days.map((d) => d.dayKey));
    const daySummaries: BlackboxDayData[] = allDayKeys.map((dayKey) => {
      const hasSnap = snapshotDates.has(dayKey);
      const galCount = galleryItems.filter((g) => {
        const d = new Date(g.createdAt).toISOString().split("T")[0];
        return d === dayKey;
      }).length;

      return buildDaySummary(dayKey, orders as any, ["Staff"], hasSnap, galCount);
    });

    // 6. Apply filter query if present
    const filteredDays = args.query ? filterByQuery(daySummaries, args.query) : daySummaries;
    const matchingDayKeys = new Set(filteredDays.map((d) => d.dayKey));

    // 7. Calculate aggregate statistics
    const totalOrders = filteredDays.reduce((sum, d) => sum + d.totalOrders, 0);
    const totalRevenue = filteredDays.reduce((sum, d) => sum + d.totalRevenue, 0);
    const totalDineIn = filteredDays.reduce((sum, d) => sum + d.byType.dine_in, 0);
    const totalPreorder = filteredDays.reduce((sum, d) => sum + d.byType.preorder, 0);
    const totalDelivery = filteredDays.reduce((sum, d) => sum + d.byType.delivery, 0);
    const totalRetail = filteredDays.reduce((sum, d) => sum + d.byType.retail, 0);

    return {
      months,
      days: filteredDays,
      matchingDayKeys: Array.from(matchingDayKeys),
      stats: {
        totalOrders,
        totalRevenue,
        byType: {
          dine_in: totalDineIn,
          preorder: totalPreorder,
          delivery: totalDelivery,
          retail: totalRetail,
        },
        activeDaysCount: filteredDays.filter((d) => d.totalOrders > 0).length,
      },
    };
  },
});

/**
 * Deep flight-recorder drilldown for a single historical day.
 */
export const getDayDetail = query({
  args: { dayKey: v.string() },
  handler: async (ctx, args) => {
    // 1. Orders on this day
    const orders = await ctx.db
      .query("customerOrders")
      .withIndex("by_day", (q) => q.eq("dayKey", args.dayKey))
      .collect();

    // 2. Menu snapshot for this day
    const snapshot = await ctx.db
      .query("dailySnapshots")
      .withIndex("by_date", (q) => q.eq("date", args.dayKey))
      .first();

    // 3. Gallery media around this day
    const startMs = new Date(args.dayKey + "T00:00:00Z").getTime();
    const endMs = startMs + 24 * 60 * 60 * 1000;

    const gallery = await ctx.db.query("galleryItems").collect();
    const dayGallery = gallery.filter((g) => g.createdAt >= startMs && g.createdAt < endMs);

    const enrichedGallery = await Promise.all(
      dayGallery.map(async (item) => {
        const media = await ctx.db.get(item.mediaId);
        let url = null;
        if (media) {
          url = await ctx.storage.getUrl(media.storageId);
        }
        return { ...item, media, url };
      })
    );

    // 4. Ledger events for this day's orders
    const orderIds = new Set(orders.map((o) => o._id));
    const ledgerEvents = [];
    for (const orderId of orderIds) {
      const events = await ctx.db
        .query("orderLedger")
        .withIndex("by_order", (q) => q.eq("orderId", orderId))
        .collect();
      ledgerEvents.push(...events);
    }
    ledgerEvents.sort((a, b) => a.at - b.at);

    // 5. Aggregated day metrics
    const summary = buildDaySummary(
      args.dayKey,
      orders as any,
      ["Owner", "Staff"],
      Boolean(snapshot),
      enrichedGallery.length
    );

    return {
      dayKey: args.dayKey,
      summary,
      orders: orders.map((o) => ({
        _id: o._id,
        dailyNumber: o.dailyNumber,
        orderType: o.orderType,
        fulfilment: o.fulfilment,
        status: o.status,
        kdsStatus: o.kdsStatus,
        paymentStatus: o.paymentStatus,
        total: o.total,
        items: o.items,
        tableNumber: o.tableNumber,
        createdAt: o.createdAt,
      })),
      snapshot: snapshot ? snapshot.snapshot : null,
      gallery: enrichedGallery,
      timeline: ledgerEvents.map((e) => ({
        seq: e.seq,
        orderId: e.orderId,
        action: e.action,
        summary: e.summary,
        at: e.at,
      })),
    };
  },
});
