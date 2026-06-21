/**
 * Shared Convex validators — the literal unions that the schema, the args, and
 * @fulala/domain must agree on. Kept here as `v.union(...)` and mirrored by the
 * `as const` arrays in @fulala/domain; a status added in one place but not the
 * other is a type error at the boundary, so schema and domain can't drift.
 */
import { v } from "convex/values";

export const orderStatus = v.union(
  v.literal("draft"),
  v.literal("submitted"),
  v.literal("confirmed"),
  v.literal("preparing"),
  v.literal("ready"),
  v.literal("served"),
  v.literal("completed"),
  v.literal("cancelled"),
);

export const paymentStatus = v.union(
  v.literal("unpaid"),
  v.literal("authorizing"),
  v.literal("authorized"),
  v.literal("capturing"),
  v.literal("captured"),
  v.literal("settled"),
  v.literal("failed"),
  v.literal("refunded"),
);

export const sessionStatus = v.union(
  v.literal("scanned"),
  v.literal("ordering"),
  v.literal("closed"),
  v.literal("abandoned"),
);

export const orderSource = v.union(
  v.literal("qr"),
  v.literal("online"),
  v.literal("staff"),
);

export const fulfillment = v.union(
  v.literal("dine-in"),
  v.literal("takeout"),
);

export const settlementMethod = v.union(
  v.literal("online"),
  v.literal("counter"),
);

export const tableStatus = v.union(
  v.literal("available"),
  v.literal("occupied"),
  v.literal("reserved"),
  v.literal("cleaning"),
);

export const userRole = v.union(
  v.literal("owner"),
  v.literal("manager"),
  v.literal("staff"),
);

// ---- Front-of-house: reservations, QR, floor (carried from the site app) ----

export const reservationStatus = v.union(
  v.literal("pending"),
  v.literal("confirmed"),
  v.literal("seated"),
  v.literal("completed"),
  v.literal("cancelled"),
  v.literal("no_show"),
);

/** A booking is for a single table, or for a whole space/room (events). */
export const reservationType = v.union(
  v.literal("table"),
  v.literal("space"),
);

export const qrCodeType = v.union(
  v.literal("table_order"),
  v.literal("menu_view"),
  v.literal("reservation"),
);

export const tableShape = v.union(
  v.literal("round"),
  v.literal("square"),
  v.literal("rectangle"),
);

/** Snapshot of the VAT regime onto an order/line so history stays stable. */
export const vatSnapshot = v.object({
  rateBps: v.number(),
  mode: v.union(v.literal("inclusive"), v.literal("exclusive")),
});
