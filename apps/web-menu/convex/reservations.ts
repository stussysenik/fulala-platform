import { v, ConvexError } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import type { MutationCtx } from "./_generated/server";
import { requireRole, MANAGER_PLUS } from "./auth";
import { getReservationSchedule } from "./settings";
import { priceAndValidateLine, orderTotals, orderItemValidator } from "./orders";
import { appendLedgerEvent } from "./orderLedger";
import { reservedSummary, confirmedSummary, releasedSummary } from "../src/lib/domain/ledger";
import {
	canReserve,
	assertReservationTransition,
	isHeldExpired,
} from "../src/lib/domain/reservation";
import type { Committed, Slot } from "../src/lib/domain/slots";
import { slotKey, generateSlots, eachDate } from "../src/lib/domain/slots";
import { slotDueAtMs, generateQrToken } from "./lib/ids";

// List reservations with filters
export const list = query({
  args: {
    date: v.optional(v.string()),
    status: v.optional(
      v.union(
        v.literal("pending"),
        v.literal("confirmed"),
        v.literal("seated"),
        v.literal("completed"),
        v.literal("cancelled"),
        v.literal("no_show")
      )
    ),
    tableId: v.optional(v.id("tables")),
  },
  handler: async (ctx, args) => {
    if (args.date) {
      return await ctx.db
        .query("reservations")
        .withIndex("by_date", (q) => q.eq("date", args.date!))
        .collect();
    } else if (args.status) {
      return await ctx.db
        .query("reservations")
        .withIndex("by_status", (q) => q.eq("status", args.status!))
        .collect();
    } else if (args.tableId) {
      return await ctx.db
        .query("reservations")
        .withIndex("by_table", (q) => q.eq("tableId", args.tableId!))
        .collect();
    }

    return await ctx.db.query("reservations").collect();
  },
});

// Get single reservation
export const get = query({
  args: { id: v.id("reservations") },
  handler: async (ctx, args) => {
    const reservation = await ctx.db.get(args.id);
    if (!reservation) return null;

    // Get table info if assigned
    let table = null;
    if (reservation.tableId) {
      table = await ctx.db.get(reservation.tableId);
    }

    return { ...reservation, table };
  },
});

// Get reservations by phone (for customer lookup)
export const getByPhone = query({
  args: { phone: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("reservations")
      .withIndex("by_phone", (q) => q.eq("phone", args.phone))
      .collect();
  },
});

// Get upcoming reservations for a date range
export const getUpcoming = query({
  args: {
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    const reservations = await ctx.db.query("reservations").collect();
    return reservations.filter(
      (r) =>
        r.date >= args.startDate &&
        r.date <= args.endDate &&
        !["cancelled", "no_show", "completed"].includes(r.status)
    );
  },
});

// Create new reservation
export const create = mutation({
  args: {
    reservationType: v.optional(v.union(v.literal("table"), v.literal("space"))),
    guestName: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    partySize: v.number(),
    date: v.string(),
    timeSlot: v.string(),
    endTime: v.optional(v.string()),
    eventType: v.optional(v.string()),
    notes: v.optional(v.string()),
    specialRequests: v.optional(v.string()),
    tableId: v.optional(v.id("tables")),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const type = args.reservationType || "table";

    // For space bookings, check for conflicting space reservations
    if (type === "space") {
      const existing = await ctx.db
        .query("reservations")
        .withIndex("by_date", (q) => q.eq("date", args.date))
        .filter((q) =>
          q.and(
            q.eq(q.field("reservationType"), "space"),
            q.neq(q.field("status"), "cancelled"),
            q.neq(q.field("status"), "no_show")
          )
        )
        .collect();

      // Check for time overlap
      for (const r of existing) {
        const existingStart = r.timeSlot;
        const existingEnd = r.endTime || r.timeSlot;
        const newStart = args.timeSlot;
        const newEnd = args.endTime || args.timeSlot;
        if (newStart < existingEnd && newEnd > existingStart) {
          throw new Error("The downstairs space is already booked for this time period");
        }
      }
    }

    // For table bookings, check table conflicts
    if (type === "table" && args.tableId) {
      const existing = await ctx.db
        .query("reservations")
        .withIndex("by_table", (q) => q.eq("tableId", args.tableId!))
        .filter((q) =>
          q.and(
            q.eq(q.field("date"), args.date),
            q.eq(q.field("timeSlot"), args.timeSlot),
            q.neq(q.field("status"), "cancelled"),
            q.neq(q.field("status"), "no_show")
          )
        )
        .first();

      if (existing) {
        throw new Error("Table already reserved for this time slot");
      }
    }

    return await ctx.db.insert("reservations", {
      reservationType: type,
      guestName: args.guestName,
      phone: args.phone,
      email: args.email,
      partySize: args.partySize,
      date: args.date,
      timeSlot: args.timeSlot,
      endTime: args.endTime,
      eventType: args.eventType,
      notes: args.notes,
      specialRequests: args.specialRequests,
      tableId: args.tableId,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Update reservation
export const update = mutation({
  args: {
    token: v.optional(v.string()),
    id: v.id("reservations"),
    guestName: v.optional(v.string()),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    partySize: v.optional(v.number()),
    date: v.optional(v.string()),
    timeSlot: v.optional(v.string()),
    endTime: v.optional(v.string()),
    notes: v.optional(v.string()),
    specialRequests: v.optional(v.string()),
    tableId: v.optional(v.id("tables")),
  },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const { token: _token, id, ...updates } = args;
    const filteredUpdates = Object.fromEntries(
      Object.entries(updates).filter(([_, v]) => v !== undefined)
    );

    await ctx.db.patch(id, {
      ...filteredUpdates,
      updatedAt: Date.now(),
    });
  },
});

// Update reservation status
export const updateStatus = mutation({
  args: {
    token: v.optional(v.string()),
    id: v.id("reservations"),
    status: v.union(
      v.literal("pending"),
      v.literal("confirmed"),
      v.literal("seated"),
      v.literal("completed"),
      v.literal("cancelled"),
      v.literal("no_show")
    ),
  },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const now = Date.now();
    const updates: {
      status: typeof args.status;
      updatedAt: number;
      confirmedAt?: number;
    } = {
      status: args.status,
      updatedAt: now,
    };

    if (args.status === "confirmed") {
      updates.confirmedAt = now;
    }

    // Update table status when seated
    if (args.status === "seated") {
      const reservation = await ctx.db.get(args.id);
      if (reservation?.tableId) {
        await ctx.db.patch(reservation.tableId, { status: "occupied" });
      }
    }

    // Free table when completed
    if (args.status === "completed" || args.status === "no_show") {
      const reservation = await ctx.db.get(args.id);
      if (reservation?.tableId) {
        await ctx.db.patch(reservation.tableId, { status: "cleaning" });
      }
    }

    await ctx.db.patch(args.id, updates);
  },
});

// Assign table to reservation
export const assignTable = mutation({
  args: {
    token: v.optional(v.string()),
    id: v.id("reservations"),
    tableId: v.id("tables"),
  },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const reservation = await ctx.db.get(args.id);
    if (!reservation) throw new Error("Reservation not found");

    // Check table availability
    const conflicting = await ctx.db
      .query("reservations")
      .withIndex("by_table", (q) => q.eq("tableId", args.tableId))
      .filter((q) =>
        q.and(
          q.eq(q.field("date"), reservation.date),
          q.eq(q.field("timeSlot"), reservation.timeSlot),
          q.neq(q.field("status"), "cancelled"),
          q.neq(q.field("status"), "no_show"),
          q.neq(q.field("_id"), args.id)
        )
      )
      .first();

    if (conflicting) {
      throw new Error("Table already reserved for this time slot");
    }

    await ctx.db.patch(args.id, {
      tableId: args.tableId,
      updatedAt: Date.now(),
    });

    // Mark table as reserved
    await ctx.db.patch(args.tableId, { status: "reserved" });
  },
});

// Shared cancellation effect: free the held table (if any) and mark cancelled.
// Both the admin cancel and the customer self-cancel funnel through here so the
// two paths can never drift.
async function applyCancellation(
  ctx: { db: any },
  reservation: { _id: any; tableId?: any },
) {
  if (reservation.tableId) {
    const table = await ctx.db.get(reservation.tableId);
    if (table && table.status === "reserved") {
      await ctx.db.patch(reservation.tableId, { status: "available" });
    }
  }
  await ctx.db.patch(reservation._id, {
    status: "cancelled",
    updatedAt: Date.now(),
  });
}

// Cancel reservation — staff action (manager+).
export const cancel = mutation({
  args: { token: v.optional(v.string()), id: v.id("reservations") },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const reservation = await ctx.db.get(args.id);
    if (!reservation) throw new Error("Reservation not found");
    await applyCancellation(ctx, reservation);
  },
});

// Customer self-cancel — public, but the caller must supply the phone the
// booking was made under. That's the same ownership proof the "look up my
// reservations by phone" flow already relies on, so a guest can cancel their
// own booking but not someone else's by guessing its id. A mismatch returns the
// same "not found" as a missing booking, never confirming a booking exists.
export const cancelByCustomer = mutation({
  args: { id: v.id("reservations"), phone: v.string() },
  handler: async (ctx, args) => {
    const reservation = await ctx.db.get(args.id);
    if (!reservation || reservation.phone !== args.phone) {
      throw new Error("Reservation not found");
    }
    await applyCancellation(ctx, reservation);
  },
});

// Get available time slots for a date
export const getAvailableSlots = query({
  args: {
    date: v.string(),
    partySize: v.number(),
  },
  handler: async (ctx, args) => {
    // Define operating hours
    const timeSlots = [
      "11:00", "11:30", "12:00", "12:30", "13:00", "13:30",
      "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
      "17:00", "17:30", "18:00", "18:30", "19:00", "19:30",
      "20:00", "20:30", "21:00", "21:30",
    ];

    // Get reservations for this date
    const reservations = await ctx.db
      .query("reservations")
      .withIndex("by_date", (q) => q.eq("date", args.date))
      .filter((q) =>
        q.and(
          q.neq(q.field("status"), "cancelled"),
          q.neq(q.field("status"), "no_show")
        )
      )
      .collect();

    // Get tables that can accommodate party size
    const tables = await ctx.db
      .query("tables")
      .withIndex("by_active", (q) => q.eq("isActive", true))
      .filter((q) => q.gte(q.field("capacity"), args.partySize))
      .collect();

    // Calculate available slots
    return timeSlots.map((slot) => {
      const reservedTableIds = reservations
        .filter((r) => r.timeSlot === slot && r.tableId)
        .map((r) => r.tableId);

      const availableTables = tables.filter(
        (t) => !reservedTableIds.includes(t._id)
      );

      return {
        time: slot,
        available: availableTables.length > 0,
        tablesAvailable: availableTables.length,
      };
    });
  },
});

// Get space availability for a date
export const getSpaceAvailability = query({
  args: { date: v.string() },
  handler: async (ctx, args) => {
    const timeBlocks = [
      { id: "morning", label: "11:00 – 15:00", start: "11:00", end: "15:00" },
      { id: "afternoon", label: "15:00 – 18:00", start: "15:00", end: "18:00" },
      { id: "evening", label: "18:00 – 22:00", start: "18:00", end: "22:00" },
      { id: "full_day", label: "11:00 – 22:00", start: "11:00", end: "22:00" },
    ];

    const spaceReservations = await ctx.db
      .query("reservations")
      .withIndex("by_date", (q) => q.eq("date", args.date))
      .filter((q) =>
        q.and(
          q.eq(q.field("reservationType"), "space"),
          q.neq(q.field("status"), "cancelled"),
          q.neq(q.field("status"), "no_show")
        )
      )
      .collect();

    return timeBlocks.map((block) => {
      const isBooked = spaceReservations.some((r) => {
        const rEnd = r.endTime || r.timeSlot;
        return r.timeSlot < block.end && rEnd > block.start;
      });
      return { ...block, available: !isBooked };
    });
  },
});

// Get reservation stats
export const getStats = query({
  args: { date: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const today = args.date || new Date().toISOString().split("T")[0];

    const reservations = await ctx.db
      .query("reservations")
      .withIndex("by_date", (q) => q.eq("date", today))
      .collect();

    return {
      total: reservations.length,
      pending: reservations.filter((r) => r.status === "pending").length,
      confirmed: reservations.filter((r) => r.status === "confirmed").length,
      seated: reservations.filter((r) => r.status === "seated").length,
      completed: reservations.filter((r) => r.status === "completed").length,
      cancelled: reservations.filter((r) => r.status === "cancelled").length,
      noShow: reservations.filter((r) => r.status === "no_show").length,
      totalGuests: reservations
        .filter((r) => !["cancelled", "no_show"].includes(r.status))
        .reduce((sum, r) => sum + r.partySize, 0),
    };
  },
});

// Reserve-and-prepay: the slotCapacity row is the serialization point for the
// table race (see schema.ts). Two guests racing for the last table both read the
// current `count`, pass the capacity check, then both try to bump the SAME row.
// Convex's OCC makes one commit and the other retry; the retrier re-reads the
// now-higher count and the capacity check fails — exactly one wins. We read the
// pre-increment count and let `canReserve` answer "room for one more?", then bump.
async function bumpSlotCapacity(
  ctx: MutationCtx,
  date: string,
  timeSlot: string,
): Promise<number> {
  const counter = await ctx.db
    .query("slotCapacity")
    .withIndex("by_slot", (q) => q.eq("date", date).eq("timeSlot", timeSlot))
    .unique();
  const existing = counter?.count ?? 0;
  if (counter) {
    await ctx.db.patch(counter._id, { count: existing + 1 });
  } else {
    await ctx.db.insert("slotCapacity", { date, timeSlot, count: 1 });
  }
  return existing; // committed tables BEFORE this booking — what canReserve sees
}

// The mirror of bumpSlotCapacity for the TTL release: a held reservation that
// never paid gives its table slot back. Convex OCC serializes this against a
// concurrent createReservation that is bumping the same row, so the count can
// never go negative — the retrier re-reads and decrements the now-lower value.
async function releaseSlotCapacity(
	ctx: MutationCtx,
	date: string,
	timeSlot: string,
): Promise<void> {
	const counter = await ctx.db
		.query("slotCapacity")
		.withIndex("by_slot", (q) => q.eq("date", date).eq("timeSlot", timeSlot))
		.unique();
	if (!counter) return; // no counter means nothing was held here — nothing to release
	if (counter.count <= 1) {
		// Last booking for the slot: drop the row entirely rather than leave a
		// zero counter that a later bump would have to special-case.
		await ctx.db.delete(counter._id);
	} else {
		await ctx.db.patch(counter._id, { count: counter.count - 1 });
	}
}

// The failure-atomic reserve+preorder binding. A guest picks a table and slot,
// and this holds the table AND writes the preorder in one transaction — so a
// concurrent booking that took the last place makes the capacity check throw and
// the whole thing aborts: no held table, no order, no half-state. Money is never
// touched here; the order is paid later through the Stripe/Intent flow, whose
// settlement webhook calls `confirmReservation`.
export const createReservation = mutation({
  args: {
    date: v.string(),
    timeSlot: v.string(),
    partySize: v.number(),
    tableId: v.id("tables"),
    items: v.array(orderItemValidator),
    guestName: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    notes: v.optional(v.string()),
    specialRequests: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const cfg = await getReservationSchedule(ctx);

    // The picker only ever offers bookable slots, but the mutation is a public
    // boundary — refuse anything outside hours or on a closed date rather than
    // hold a table the restaurant isn't serving.
    const bookable = generateSlots(args.date, cfg).some(
      (s) => s.time === args.timeSlot,
    );
    if (!bookable) {
      throw new ConvexError({
        code: "slot_unavailable",
        slot: { date: args.date, time: args.timeSlot },
      });
    }

    // Server-authoritative pricing: reprice every line off the menu and discard
    // whatever price the client sent. The stored order never names its own price.
    const priced = await Promise.all(
      args.items.map((item) =>
        priceAndValidateLine(
          { db: ctx.db },
          item,
          "createReservation",
        ),
      ),
    );
    const totals = orderTotals(priced);

    // Committed demand for this slot BEFORE we add ours. Tables come from the
    // contended slotCapacity counter; kitchen load from committed orders whose
    // dueAt falls inside the slot window.
    const existingTables = await bumpSlotCapacity(ctx, args.date, args.timeSlot);
    const slotStart = slotDueAtMs(args.date, args.timeSlot);
    const slotEnd = slotStart + cfg.slotMinutes * 60_000;
    const committedOrders = await ctx.db
      .query("customerOrders")
      .withIndex("by_due", (q) =>
        q.gte("dueAt", slotStart).lt("dueAt", slotEnd),
      )
      .filter((q) =>
        q.or(
          q.eq(q.field("status"), "active"),
          q.eq(q.field("status"), "submitted"),
        ),
      )
      .collect();

    const slot: Slot = { date: args.date, time: args.timeSlot };
    const committed: Committed = {
      reservations: new Map([[slotKey(slot), existingTables]]),
      orders: new Map([[slotKey(slot), committedOrders.length]]),
    };
    const decision = canReserve(slot, committed, cfg);
    if (!decision.ok) {
      throw new ConvexError({
        code: "slot_full",
        reason: decision.reason,
        slot: { date: args.date, time: args.timeSlot },
      });
    }

    // Cross-link the held reservation and the active preorder in one tx.
    const reservationId = await ctx.db.insert("reservations", {
      reservationType: "table",
      tableId: args.tableId,
      guestName: args.guestName,
      phone: args.phone,
      email: args.email,
      partySize: args.partySize,
      date: args.date,
      timeSlot: args.timeSlot,
      status: "held",
      notes: args.notes,
      specialRequests: args.specialRequests,
      createdAt: now,
      updatedAt: now,
      heldAt: now,
    });

    const orderId = await ctx.db.insert("customerOrders", {
      sessionId: `reserve:${generateQrToken()}`,
      status: "active",
      items: priced,
      subtotal: totals.subtotal,
      tax: totals.tax,
      total: totals.total,
      tableId: args.tableId,
      source: "online",
      orderType: "preorder",
      fulfilment: "eat_in",
      dueAt: slotStart,
      contact: { name: args.guestName, phone: args.phone, email: args.email },
      createdAt: now,
      boundReservationId: reservationId,
    });

    await ctx.db.patch(reservationId, {
      boundOrderId: orderId,
      updatedAt: now,
    });

    await appendLedgerEvent(ctx, {
      orderId,
      action: "reserved",
      summary: reservedSummary(slot),
      payload: {
        reservationId,
        slot,
        partySize: args.partySize,
        itemCount: priced.length,
      },
    });

    return { reservationId, orderId, total: totals.total };
  },
});

// Confirm a held reservation — the settlement seam. The Stripe webhook settles
// the order (markPaid) and then calls THIS in the same transaction, so a paid
// reservation is always confirmed and a confirmed reservation always has a paid
// order. Never call from the client: confirmation is payment's prerogative.
export const confirmReservation = internalMutation({
  args: { reservationId: v.id("reservations") },
  handler: async (ctx, { reservationId }) => {
    const reservation = await ctx.db.get(reservationId);
    if (!reservation) throw new Error("Reservation not found");
    if (reservation.status === "confirmed") return; // idempotent re-delivery
    assertReservationTransition(reservation.status, "confirmed");

    const now = Date.now();
    await ctx.db.patch(reservationId, {
      status: "confirmed",
      confirmedAt: now,
      updatedAt: now,
    });

    if (reservation.boundOrderId) {
      await appendLedgerEvent(ctx, {
        orderId: reservation.boundOrderId,
        action: "confirmed",
        summary: confirmedSummary({
          date: reservation.date,
          time: reservation.timeSlot,
        }),
        payload: { reservationId },
      });
    }
  },
});

// Payment-failure release. The TTL sweeper returns abandoned holds after
// HELD_TTL_MS, but a guest who TRIED to pay and failed should not wait a
// quarter-hour for their table to come back — the moment confirmPayment
// reports failure, the client calls this to cancel the held reservation and
// return the place to the pool immediately. Same shape as the TTL release
// (assertReservationTransition guards the transition, releaseSlotCapacity
// returns the slot, reservation_released ledger event names the slot) but
// keyed to a single reservation and idempotent: a second call on an already-
// cancelled row is a no-op. The single source of truth for releasing a held
// reservation — the TTL sweep calls it directly; the guest-facing
// cancelReservation mutation delegates to it. Not called from the client.
export const releaseHeldReservation = internalMutation({
  args: { reservationId: v.id("reservations") },
  handler: async (ctx, { reservationId }) => {
    const reservation = await ctx.db.get(reservationId);
    if (!reservation) return;
    if (reservation.status !== "held") return; // already confirmed/cancelled — nothing to release
    assertReservationTransition(reservation.status, "cancelled");

    const now = Date.now();
    await ctx.db.patch(reservationId, {
      status: "cancelled",
      updatedAt: now,
    });
    await releaseSlotCapacity(ctx, reservation.date as string, reservation.timeSlot as string);

    if (reservation.boundOrderId) {
      await appendLedgerEvent(ctx, {
        orderId: reservation.boundOrderId,
        action: "reservation_released",
        summary: releasedSummary({
          date: reservation.date,
          time: reservation.timeSlot,
        }),
        payload: { reservationId, reason: "payment_failed" },
      });
    }
  },
});

// The guest-facing payment-failure seam. A held reservation is anonymous — the
// only proof of ownership is the reservationId handed back at creation — so
// this mutation is open: it re-derives authority from the row itself. The guard
// inside releaseHeldReservation makes it a no-op unless the row is still `held`,
// so a retry or a caller presenting a confirmed/cancelled id cannot move it.
// Delegates to the internal release so the TTL sweep and the client share one
// rule (transition + slot return + ledger event).
export const cancelReservation = mutation({
  args: { reservationId: v.id("reservations") },
  handler: async (ctx, { reservationId }) => {
    await ctx.runMutation(internal.reservations.releaseHeldReservation, { reservationId });
  },
});

// How long a guest may hold a table+slot before paying. Past this, the release
// job cancels the reservation and returns the place to the pool. 15 minutes is
// long enough to fill in card details, short enough that an abandoned hold does
// not turn away the next guest for long. Only `held` rows ever expire —
// `confirmed` bookings hold their table until seated/no-show and are never
// reaped (see isHeldExpired).
export const HELD_TTL_MS = 15 * 60 * 1000;

// The held-TTL release job. A cron calls this on an interval; it scans every
// `held` reservation and, for each whose `heldAt + HELD_TTL_MS` has passed,
// cancels it (assertReservationTransition guards the transition), returns its
// table slot to the pool, and appends a `reservation_released` ledger event.
// Confirmed/seated/completed/no-show rows are never touched — isHeldExpired is
// `held`-only by construction. Returns the number released so the cron's run
// is observable. Internal-only: this is a maintenance sweep, never client-called.
export const releaseExpiredReservations = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const held = await ctx.db
      .query("reservations")
      .withIndex("by_status", (q) => q.eq("status", "held"))
      .collect();

    let released = 0;
    for (const r of held) {
      if (!isHeldExpired(r.status, r.heldAt as number | undefined, now, HELD_TTL_MS)) {
        continue;
      }
      assertReservationTransition(r.status, "cancelled");

      await ctx.db.patch(r._id, {
        status: "cancelled",
        updatedAt: now,
      });
      await releaseSlotCapacity(ctx, r.date, r.timeSlot);

      if (r.boundOrderId) {
        await appendLedgerEvent(ctx, {
          orderId: r.boundOrderId,
          action: "reservation_released",
          summary: releasedSummary({ date: r.date, time: r.timeSlot }),
          payload: { reservationId: r._id, reason: "held_ttl" },
        });
      }
      released++;
    }
    return { released };
  },
});

// The availability projection the guest `/reserve` picker reads. Pure
// `calendarForRange` is the one truth, but it runs on the CLIENT (the picker
// re-derives as the guest flips days without a server round-trip per click), so
// this query hands the client the two inputs it needs: the serializable schedule
// config and the committed demand bucketed per slot. The client rebuilds the
// Maps/Sets and runs `calendarForRange` — so the picker and the staff planner
// render the exact same numbers the binding mutation enforces, with no second
// implementation. Returns entries (not Maps/Sets) because those don't survive
// Convex's JSON wire.
export const getAvailability = query({
  args: {
    start: v.string(),
    end: v.string(),
  },
  handler: async (ctx, { start, end }) => {
    const cfg = await getReservationSchedule(ctx);

    // Every slot in the range as { slotKey, start, end }. The client regenerates
    // this from cfg; we need the window here to bucket committed orders by slot.
    const slots: { slotKey: string; date: string; time: string; start: number; end: number }[] = []
    for (const day of eachDate(start, end)) {
      for (const slot of generateSlots(day, cfg)) {
        const s = slotDueAtMs(slot.date, slot.time);
        slots.push({ slotKey: slotKey(slot), date: slot.date, time: slot.time, start: s, end: s + cfg.slotMinutes * 60_000 });
      }
    }
    const firstStart = slots[0]?.start ?? slotDueAtMs(start, cfg.open);
    const lastEnd = slots.length ? slots[slots.length - 1].end : firstStart;

    // Committed tables per slot come straight from the contended counter.
    const resEntries: [string, number][] = [];
    const capRows = await ctx.db
      .query("slotCapacity")
      .withIndex("by_slot", (q) => q.gte("date", start).lte("date", end))
      .collect();
    for (const row of capRows) {
      resEntries.push([slotKey({ date: row.date, time: row.timeSlot }), row.count]);
    }

    // Committed kitchen demand: active/submitted orders whose dueAt falls in a
    // slot window. Bucket each into the slot it belongs to (greatest start <=
    // dueAt). Bound reservation orders carry dueAt = slotStart, so this agrees
    // with the binding mutation's own count.
    const orderCounts = new Map<string, number>();
    const orders = await ctx.db
      .query("customerOrders")
      .withIndex("by_due", (q) => q.gte("dueAt", firstStart).lt("dueAt", lastEnd))
      .filter((q) => q.or(q.eq(q.field("status"), "active"), q.eq(q.field("status"), "submitted")))
      .collect();
    for (const o of orders) {
      const slot = slots.find((w) => w.start <= o.dueAt && o.dueAt < w.end);
      if (!slot) continue;
      orderCounts.set(slot.slotKey, (orderCounts.get(slot.slotKey) ?? 0) + 1);
    }

    return {
      cfg: {
        open: cfg.open,
        close: cfg.close,
        slotMinutes: cfg.slotMinutes,
        closedDates: [...cfg.closedDates],
        capacity: cfg.capacity,
      },
      reservations: resEntries,
      orders: [...orderCounts.entries()],
    };
  },
});

// Resolves ONE concrete table to hold for a slot. The guest reserves against the
// pool (`totalTables`), not a chosen table — the restaurant seats them — so the
// picker never shows individual tables. This finds a table not already held/
// confirmed/seated for the slot and returns its id for the binding mutation.
// It is a HINT, not a lock: the mutation re-checks capacity and throws
// `slot_full` if the table was just taken, and the surface shows the "just
// filled" refusal. Returns null when every table is committed.
export const findFreeTable = query({
  args: {
    date: v.string(),
    timeSlot: v.string(),
  },
  handler: async (ctx, { date, timeSlot }) => {
    const taken = new Set(
      (
        await ctx.db
          .query("reservations")
          .withIndex("by_date", (q) => q.eq("date", date).eq("timeSlot", timeSlot))
          .collect()
      )
        .filter((r) => (r.status as string) !== "cancelled" && (r.status as string) !== "no_show")
        .map((r) => r.tableId as string),
    );

    const tables = await ctx.db
      .query("tables")
      .withIndex("by_active", (q) => q.eq("isActive", true))
      .collect();
    const free = tables.find((t) => !taken.has(t._id as string));
    return free ? (free._id as string) : null;
  },
});
