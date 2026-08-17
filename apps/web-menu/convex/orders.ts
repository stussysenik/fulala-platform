import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import {
  validateSelections,
  legacyToOptionGroups,
  type OptionSelections,
} from "../src/lib/domain/optionValidation";
import { computeTotals, ACTIVE_VAT_CONFIG } from "../src/lib/domain/pricing";
import { formatOrderNumber } from "../src/lib/domain/orderNumber";
import {
  itemAddedSummary,
  submittedSummary,
  cancelledSummary,
} from "../src/lib/domain/ledger";
import {
  assertTransitionForType,
  projectStatus,
} from "../src/lib/domain/orderStateMachine";
import { validateOrderShape, DEFAULT_FULFILMENT } from "../src/lib/domain/orderType";
import { urgencyOf, URGENCY_RANK, promisedAt } from "../src/lib/domain/urgency";
import { summariseDay } from "../src/lib/domain/board";
import { pragueDayKey } from "./lib/ids";
import { appendLedgerEvent } from "./orderLedger";
import { withPaymentStatus, paymentStatusOf } from "./lib/payments";
import { assertCapacity } from "./lib/capacity";
import { prepLeadMinutes } from "./settings";
import { requireRole, MANAGER_PLUS, WAITER_PLUS } from "./auth";

// Single source of truth for order money (VAT-inclusive 12%), shared verbatim with
// the cart UI via ACTIVE_VAT_CONFIG so server-stored and client-shown totals agree.
function orderTotals(items: { unitPrice: number; quantity: number }[]) {
  return computeTotals(
    items.map((i) => ({ unitPrice: i.unitPrice, quantity: i.quantity })),
    ACTIVE_VAT_CONFIG,
  );
}

// Order item validator
const orderItemValidator = v.object({
  menuItemId: v.id("menuItems"),
  name: v.string(),
  quantity: v.number(),
  unitPrice: v.number(),
  selectedModifiers: v.optional(v.object({
    noodleType: v.optional(v.string()),
    temperature: v.optional(v.string()),
    spiceLevel: v.optional(v.string()),
    brothType: v.optional(v.string()),
    fryingDegree: v.optional(v.string()),
    sugarLevel: v.optional(v.string()),
    addOns: v.optional(v.array(v.string())),
  })),
  // Per-line kitchen note ("no peanuts", "extra crispy"). Surfaced on the KDS ticket.
  note: v.optional(v.string()),
});

type SelectedModifiers = {
  noodleType?: string;
  temperature?: string;
  spiceLevel?: string;
  brothType?: string;
  fryingDegree?: string;
  sugarLevel?: string;
  addOns?: string[];
};

// The stored order line uses fixed modifier keys; validation speaks in
// group-keyed selections. Dropping undefined entries keeps "not selected"
// distinct from "selected nothing".
function toSelections(modifiers: SelectedModifiers | undefined): OptionSelections {
  const selections: OptionSelections = {};
  for (const [key, value] of Object.entries(modifiers ?? {})) {
    if (value !== undefined) selections[key] = value;
  }
  return selections;
}

// The money-integrity boundary. Turns an untrusted client order line into the
// authoritative stored line: (1) the same option validation the modifier sheet
// runs client-side, and (2) — critically — it OVERWRITES unitPrice with the
// current DB price of the referenced menu item. The client never names its own
// price; a line claiming `unitPrice: 1` for a 189 CZK dish is repriced to 189
// before it ever reaches orderTotals or the Stripe PaymentIntent. The menu item
// is fetched once and drives both checks.
async function priceAndValidateLine<
  T extends {
    menuItemId: string;
    selectedModifiers?: SelectedModifiers;
    unitPrice: number;
  },
>(ctx: { db: any }, item: T, context: string): Promise<T> {
  const menuItem = await ctx.db.get(item.menuItemId);
  if (!menuItem) throw new Error(`${context}: menu item not found`);
  const issues = validateSelections(
    legacyToOptionGroups(menuItem),
    toSelections(item.selectedModifiers),
  );
  if (issues.length > 0) {
    throw new Error(
      `${context}: invalid options for "${menuItem.name}" — ${issues
        .map((i) => i.message)
        .join("; ")}`,
    );
  }
  // Authoritative price — the client-supplied unitPrice is discarded.
  return { ...item, unitPrice: menuItem.price };
}

// Get order by session ID
export const getOrder = query({
  args: { sessionId: v.string() },
  handler: async (ctx, args) => {
    const orders = await ctx.db
      .query("customerOrders")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .collect();

    // Return the active order if exists
    return orders.find((o) => o.status === "active") ?? null;
  },
});

// Single order by id — for the printable kitchen ticket (Milestone D), and the
// order the refund action reads before it touches Stripe.
export const getOrderById = query({
  args: { orderId: v.id("customerOrders") },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    return order ? await withPaymentStatus(ctx, order) : null;
  },
});

// The guest's most recent order for this session, in ANY state — backs the live
// "track your order" status view after checkout (getOrder only returns the active
// cart, which is empty once submitted).
export const getLatestForSession = query({
  args: { sessionId: v.string() },
  handler: async (ctx, args) => {
    const orders = await ctx.db
      .query("customerOrders")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .collect();
    if (orders.length === 0) return null;
    const latest = orders.sort((a, b) => b.createdAt - a.createdAt)[0];
    return await withPaymentStatus(ctx, latest);
  },
});

// Get all orders (for admin)
export const getAllOrders = query({
  args: {
    status: v.optional(v.union(v.literal("active"), v.literal("submitted"), v.literal("completed"))),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let orders;
    const statusFilter = args.status;

    if (statusFilter) {
      orders = await ctx.db
        .query("customerOrders")
        .withIndex("by_status", (q) => q.eq("status", statusFilter))
        .collect();
    } else {
      orders = await ctx.db.query("customerOrders").collect();
    }

    // Sort by creation date, newest first
    orders.sort((a, b) => b.createdAt - a.createdAt);

    const page = args.limit ? orders.slice(0, args.limit) : orders;
    return await Promise.all(page.map((o) => withPaymentStatus(ctx, o)));
  },
});

/**
 * Per-table order summary for the QR/seating dashboard. One row per table that
 * has ordered today: order count + total revenue (CZK) + last order time.
 * Tables with no orders today are absent — the UI fills them as "no orders".
 * Read-only; no role gate (the guest path is unauthenticated, this feeds the
 * same dashboard the waiter's board reads).
 */
export const tableOrderStats = query({
  args: {},
  handler: async (ctx) => {
    const dayKey = pragueDayKey();
    const todays = await ctx.db
      .query("customerOrders")
      .withIndex("by_day", (q) => q.eq("dayKey", dayKey))
      .collect();
    const stats = new Map<
      string,
      { orderCount: number; totalCents: number; lastOrderAt: number }
    >();
    for (const o of todays) {
      if (!o.tableId) continue;
      const key = o.tableId;
      const cur = stats.get(key) ?? { orderCount: 0, totalCents: 0, lastOrderAt: 0 };
      cur.orderCount += 1;
      cur.totalCents += o.total;
      cur.lastOrderAt = Math.max(cur.lastOrderAt, o.createdAt);
      stats.set(key, cur);
    }
    return Array.from(stats.entries()).map(([tableId, s]) => ({
      tableId,
      ...s,
    }));
  },
});

// THE command center feed (CANON: "one central view"). Every open order, of every
// type, in one round trip — plus the day strip folded from the same rows, so the
// strip and the board can never disagree about a tick.
//
// Open == stored status "submitted": the lane is projected from kdsStatus, so
// preparing / ready / served all live under it. Completed and cancelled fall off.
// Money is counted over the whole Prague day, not only what is still open, which
// is why there are two indexed reads and no N+1 anywhere: nothing here joins to
// tables or menu items — the row carries its own table number and line names.
export const boardQuery = query({
  args: { token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    // The command center is a service surface, not a kitchen one: a kitchen user
    // works the board at /admin/board and is redirected away from here. The
    // redirect is the convenience; this line is the reason it cannot be bypassed.
    const user = await requireRole(ctx, args.token, WAITER_PLUS);
    const now = Date.now();
    const leadMinutes = await prepLeadMinutes(ctx);

    const open = await ctx.db
      .query("customerOrders")
      .withIndex("by_status", (q) => q.eq("status", "submitted"))
      .collect();
    const today = await ctx.db
      .query("customerOrders")
      .withIndex("by_day", (q) => q.eq("dayKey", pragueDayKey(now)))
      .collect();

    const priced = await Promise.all(
      open.map(async (o) => ({ o, paymentStatus: await paymentStatusOf(ctx, o) })),
    );

    const rows = priced
      .map(({ o, paymentStatus }) => ({
        _id: o._id,
        dailyNumber: o.dailyNumber ?? null,
        dayKey: o.dayKey ?? null,
        channel: o.channel ?? "main",
        orderType: o.orderType,
        fulfilment: o.fulfilment,
        dueAt: o.dueAt,
        state: projectStatus(o.status, o.kdsStatus),
        // Sorted by dueAt; banded against the promise, so a walk-in is not
        // "overdue" one second after it was typed.
        urgency: urgencyOf(promisedAt(o.dueAt, o.createdAt, leadMinutes), now, leadMinutes),
        // Where it goes: a table, an address, or a person at the counter.
        tableNumber: o.tableNumber ?? null,
        address: o.address ?? null,
        contact: o.contact ?? null,
        total: o.total,
        paymentStatus,
        paymentMethod: o.paymentMethod ?? null,
        itemCount: o.items.reduce((n, i) => n + i.quantity, 0),
        source: o.source ?? "qr",
        createdAt: o.createdAt,
      }))
      // Overdue first, then the closest promise — the board's whole argument.
      .sort((a, b) => URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] || a.dueAt - b.dueAt);

    const summary = summariseDay(
      rows.map((r) => ({ dueAt: r.dueAt, urgency: r.urgency })),
      await Promise.all(
        today.map(async (o) => ({
          total: o.total,
          paymentStatus: await paymentStatusOf(ctx, o),
          cancelled: o.status === "cancelled",
        })),
      ),
      now,
    );

    return { now, leadMinutes, role: user.role, orders: rows, summary };
  },
});

// Create a new order.
//
// The order TYPE is fixed here and nowhere else — it is how the order entered
// the restaurant, and an order cannot change how it arrived (task 2.4). Shape
// validation runs before a single price is computed, so a delivery with no
// address is refused while the cart is still empty rather than at checkout.
// Omitting `orderType` means dine_in, which keeps every existing QR caller
// working unchanged.
export const createOrder = mutation({
  args: {
    sessionId: v.string(),
    tableNumber: v.optional(v.string()),
    orderType: v.optional(
      v.union(
        v.literal("dine_in"),
        v.literal("preorder"),
        v.literal("delivery"),
        v.literal("retail")
      )
    ),
    tableId: v.optional(v.id("tables")),
    fulfilment: v.optional(v.union(v.literal("eat_in"), v.literal("takeaway"))),
    dueAt: v.optional(v.number()),
    contact: v.optional(
      v.object({
        name: v.string(),
        phone: v.optional(v.string()),
        email: v.optional(v.string()),
      })
    ),
    address: v.optional(
      v.object({
        line1: v.string(),
        city: v.string(),
        postcode: v.string(),
        note: v.optional(v.string()),
      })
    ),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const orderType = args.orderType ?? "dine_in";

    // A dine-in order identifies its table by number today; the shape validator
    // only needs *some* table binding, so the number stands in when no id is
    // passed. Everything else maps straight across.
    const shape = validateOrderShape({
      orderType,
      createdAt: now,
      tableId: args.tableId ?? args.tableNumber,
      fulfilment: args.fulfilment,
      dueAt: args.dueAt,
      contact: args.contact,
      address: args.address,
    });
    if (!shape.ok) {
      throw new Error(`${shape.error.code}: ${shape.error.message}`);
    }

    const orderId = await ctx.db.insert("customerOrders", {
      sessionId: args.sessionId,
      status: "active",
      items: [],
      subtotal: 0,
      tax: 0,
      total: 0,
      tableNumber: args.tableNumber,
      tableId: args.tableId,
      orderType: shape.value.orderType,
      fulfilment: shape.value.fulfilment,
      dueAt: shape.value.dueAt,
      contact: args.contact,
      address: args.address,
      createdAt: now,
    });
    await appendLedgerEvent(ctx, {
      orderId,
      action: "created",
      summary: "Order started",
      payload: {
        tableNumber: args.tableNumber ?? null,
        orderType: shape.value.orderType,
        fulfilment: shape.value.fulfilment,
        dueAt: shape.value.dueAt,
      },
    });
    return orderId;
  },
});

// Add item to order
export const addItemToOrder = mutation({
  args: {
    sessionId: v.string(),
    item: orderItemValidator,
    // Table binding (Milestone C) — carried on the order so the kitchen board and
    // the bill know which table to serve. All optional: a walk-up /order with no
    // scan still works (source defaults to "online").
    tableId: v.optional(v.id("tables")),
    tableNumber: v.optional(v.string()),
    source: v.optional(
      v.union(v.literal("qr"), v.literal("staff"), v.literal("online")),
    ),
  },
  handler: async (ctx, args) => {
    // Truth at the boundary: validate options AND reprice from the DB, so an
    // order line the kitchen can't honor — or one carrying a spoofed price —
    // never gets stored.
    const item = await priceAndValidateLine(ctx, args.item, "addItemToOrder");

    // Authoritative table binding: a client-supplied tableId is honored only
    // after confirming it's a real, active table, and the kitchen-facing
    // tableNumber is then derived from that table's DB label — never the
    // client's free-text value, which the kitchen would otherwise trust for
    // delivery. A bogus/inactive tableId is rejected outright.
    let boundTableNumber = args.tableNumber;
    if (args.tableId) {
      const table = await ctx.db.get(args.tableId);
      if (!table || !table.isActive) {
        throw new Error("addItemToOrder: unknown or inactive table");
      }
      boundTableNumber = table.label;
    }

    // Find or create active order for this session
    const orders = await ctx.db
      .query("customerOrders")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .collect();

    let order = orders.find((o) => o.status === "active");

    if (!order) {
      // Create new order, binding the table/source it originated from. This is
      // the tap-Add-first path: no order type was ever chosen, so it is the one
      // the guest is already living — dine_in, due now. A guest who wants a
      // preorder, delivery, or retail order goes through `createOrder`, which
      // validates the shape; `orderType` is settable only there (2.4).
      const totals = orderTotals([item]);
      const now = Date.now();
      const orderId = await ctx.db.insert("customerOrders", {
        sessionId: args.sessionId,
        status: "active",
        items: [item],
        subtotal: totals.subtotal,
        tax: totals.tax,
        total: totals.total,
        tableId: args.tableId,
        tableNumber: boundTableNumber,
        source: args.source ?? (args.tableId ? "qr" : "online"),
        orderType: "dine_in",
        fulfilment: DEFAULT_FULFILMENT.dine_in,
        dueAt: now,
        createdAt: now,
      });
      await appendLedgerEvent(ctx, {
        orderId,
        action: "created",
        summary: "Order started",
        payload: { tableNumber: boundTableNumber ?? null },
      });
      await appendLedgerEvent(ctx, {
        orderId,
        action: "item_added",
        summary: itemAddedSummary(item),
        payload: { name: item.name, quantity: item.quantity },
      });
      return orderId;
    }

    // Add to existing order. Late-bind the table if the first item predated the
    // scan (guest browsed /order, then scanned) — never overwrite an existing bind.
    const newItems = [...order.items, item];
    const { subtotal, tax, total } = orderTotals(newItems);

    await ctx.db.patch(order._id, {
      items: newItems,
      subtotal,
      tax,
      total,
      tableId: order.tableId ?? args.tableId,
      tableNumber: order.tableNumber ?? boundTableNumber,
      source: order.source ?? args.source,
      updatedAt: Date.now(),
    });

    await appendLedgerEvent(ctx, {
      orderId: order._id,
      action: "item_added",
      summary: itemAddedSummary(item),
      payload: { name: item.name, quantity: item.quantity },
    });

    return order._id;
  },
});

// Update item quantity in order
export const updateItemQuantity = mutation({
  args: {
    sessionId: v.string(),
    itemIndex: v.number(),
    quantity: v.number(),
  },
  handler: async (ctx, args) => {
    const orders = await ctx.db
      .query("customerOrders")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .collect();

    const order = orders.find((o) => o.status === "active");
    if (!order) throw new Error("No active order found");

    let newItems = [...order.items];

    if (args.quantity <= 0) {
      // Remove item
      newItems.splice(args.itemIndex, 1);
    } else {
      // Update quantity
      newItems[args.itemIndex] = {
        ...newItems[args.itemIndex],
        quantity: args.quantity,
      };
    }

    const { subtotal, tax, total } = orderTotals(newItems);

    await ctx.db.patch(order._id, {
      items: newItems,
      subtotal,
      tax,
      total,
      updatedAt: Date.now(),
    });
  },
});

// Remove item from order
export const removeItemFromOrder = mutation({
  args: {
    sessionId: v.string(),
    itemIndex: v.number(),
  },
  handler: async (ctx, args) => {
    const orders = await ctx.db
      .query("customerOrders")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .collect();

    const order = orders.find((o) => o.status === "active");
    if (!order) throw new Error("No active order found");

    const newItems = order.items.filter((_, i) => i !== args.itemIndex);
    const { subtotal, tax, total } = orderTotals(newItems);

    await ctx.db.patch(order._id, {
      items: newItems,
      subtotal,
      tax,
      total,
      updatedAt: Date.now(),
    });
  },
});

// Update order notes
export const updateOrderNotes = mutation({
  args: {
    sessionId: v.string(),
    notes: v.string(),
  },
  handler: async (ctx, args) => {
    const orders = await ctx.db
      .query("customerOrders")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .collect();

    const order = orders.find((o) => o.status === "active");
    if (!order) throw new Error("No active order found");

    await ctx.db.patch(order._id, {
      notes: args.notes,
      updatedAt: Date.now(),
    });
  },
});

// Update table number
export const updateTableNumber = mutation({
  args: {
    sessionId: v.string(),
    tableNumber: v.string(),
  },
  handler: async (ctx, args) => {
    const orders = await ctx.db
      .query("customerOrders")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .collect();

    const order = orders.find((o) => o.status === "active");
    if (!order) throw new Error("No active order found");

    // A scanned order is locked to the table it was opened from — its
    // tableNumber is the DB label bound in addItemToOrder and can't be
    // re-pointed by editing the field. No-op (not an error) so the checkout
    // flow, which calls this whenever a table number is set, still succeeds.
    if (order.tableId) return;

    await ctx.db.patch(order._id, {
      tableNumber: args.tableNumber,
      updatedAt: Date.now(),
    });
  },
});

// Claim the next daily order number for a (Prague day, channel), atomically.
// Concurrent submits patch the SAME counter doc, so Convex's OCC serializes them
// and every order gets a distinct number. Returns 1 for the day's first order.
async function claimDailyNumber(
  ctx: { db: any },
  dayKey: string,
  channel: "main" | "special",
): Promise<number> {
  const counter = await ctx.db
    .query("orderCounters")
    .withIndex("by_day_channel", (q: any) =>
      q.eq("dayKey", dayKey).eq("channel", channel),
    )
    .unique();
  if (!counter) {
    await ctx.db.insert("orderCounters", { dayKey, channel, next: 2 });
    return 1;
  }
  const n = counter.next as number;
  await ctx.db.patch(counter._id, { next: n + 1 });
  return n;
}

// Submit order — stamps the daily number and freezes the line items.
export const submitOrder = mutation({
  args: {
    sessionId: v.string(),
    // Authoritative line items at submit. The cart is the source of truth:
    // quantity edits and per-line notes made after "add" live only in the
    // client cart (see stores/order.ts), so checkout sends the final cart and
    // we write it as the order of record. Omitted (e.g. the verify script) →
    // fall back to the stored mirror from addItemToOrder.
    items: v.optional(v.array(orderItemValidator)),
    // "special" orders (off-menu, comps, events) get their own daily sequence.
    channel: v.optional(v.union(v.literal("main"), v.literal("special"))),
  },
  handler: async (ctx, args) => {
    const orders = await ctx.db
      .query("customerOrders")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .collect();

    const order = orders.find((o) => o.status === "active");
    if (!order) throw new Error("No active order found");

    const rawItems = args.items ?? order.items;
    if (rawItems.length === 0) throw new Error("Cannot submit empty order");

    // Re-validate AND re-price every line at submission: option configs may have
    // changed (or required groups been added) since the item went into the cart,
    // and the client-sent totals are never trusted — each unitPrice is re-derived
    // from the current DB price. `items` is the authoritative order of record and
    // the sole basis for orderTotals → the Stripe charge amount.
    const items = await Promise.all(
      rawItems.map((raw) => priceAndValidateLine(ctx, raw, "submitOrder")),
    );

    // Capacity, from the server's own state — an item 86'd while the cart sat
    // open is refused here, before a number is claimed or a line is frozen.
    await assertCapacity(ctx, { items });

    // Authoritative lifecycle guard: active → submitted only. `order.status` is
    // `active` by construction here, but routing every write through the shared
    // state machine keeps the rule in one place and impossible to bypass. The
    // per-type gate is the same door for all four types today; it stays the only
    // door if one of them ever skips a state on the way in.
    assertTransitionForType(
      order.orderType ?? "dine_in",
      projectStatus(order.status),
      "submitted",
    );

    const { subtotal, tax, total } = orderTotals(items);
    const channel = args.channel ?? "main";
    const dayKey = pragueDayKey();
    const dailyNumber = await claimDailyNumber(ctx, dayKey, channel);

    await ctx.db.patch(order._id, {
      status: "submitted",
      items,
      subtotal,
      tax,
      total,
      dailyNumber,
      dayKey,
      channel,
      updatedAt: Date.now(),
    });

    const orderNumber = formatOrderNumber(
      { dailyNumber, dayKey, source: order.source, channel },
      "sourced",
    );
    await appendLedgerEvent(ctx, {
      orderId: order._id,
      action: "submitted",
      summary: submittedSummary(orderNumber, items.length),
      payload: { dailyNumber, dayKey, channel, itemCount: items.length, total },
    });

    return order._id;
  },
});

// Settling a ticket lives in exactly one place: `kds.complete`, which runs the
// per-type transition gate (only a `served` order completes) and is open to
// KITCHEN_PLUS — a superset of WAITER_PLUS, so the waiter's settle action is
// unchanged. The old unguarded `orders.completeOrder` had no callers.

// Cancel order (staff action — waiter+). Allowed from any pre-served state
// (active/submitted/preparing/ready); a served or terminal order can no longer
// be cancelled (refund it instead). The reason is required and recorded on the
// tamper-evident ledger so the cancellation is auditable.
export const cancelOrder = mutation({
  args: {
    token: v.optional(v.string()),
    orderId: v.id("customerOrders"),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    // Manager tier, not waiter: voiding an order is a money event, and the
    // command center's role scoping says so on screen (access-control spec,
    // "Waiter cannot cancel"). `legalActions` offers the button to exactly the
    // roles this line admits.
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new Error("Order not found");

    const reason = args.reason.trim();
    if (!reason) throw new Error("A cancellation reason is required");

    // State-machine guard: rejects cancelling a served/completed/already-
    // cancelled order before any write happens.
    assertTransitionForType(
      order.orderType ?? "dine_in",
      projectStatus(order.status, order.kdsStatus),
      "cancelled",
    );

    await ctx.db.patch(args.orderId, {
      status: "cancelled",
      updatedAt: Date.now(),
    });
    await appendLedgerEvent(ctx, {
      orderId: args.orderId,
      action: "cancelled",
      summary: cancelledSummary(reason),
      payload: { reason },
    });
  },
});

// Clear order
export const clearOrder = mutation({
  args: {
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const orders = await ctx.db
      .query("customerOrders")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .collect();

    const order = orders.find((o) => o.status === "active");
    if (!order) return;

    await ctx.db.patch(order._id, {
      items: [],
      subtotal: 0,
      tax: 0,
      total: 0,
      updatedAt: Date.now(),
    });
  },
});

// Delete order — destructive, manager+.
export const deleteOrder = mutation({
  args: {
    token: v.optional(v.string()),
    orderId: v.id("customerOrders"),
  },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    await ctx.db.delete(args.orderId);
  },
});
