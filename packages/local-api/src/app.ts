import { Hono } from "hono";
import { db } from "@fulala/local-db";
import {
  categories,
  menuItems,
  customerOrders,
  tables,
  floorPlans,
  qrCodes,
  adminUsers,
  orderLedger,
  orderCounters,
} from "@fulala/local-db";
import { eq, and, desc, asc, sql } from "drizzle-orm";

export const app = new Hono();

// ── health ─────────────────────────────────────────────────────────────────
app.get("/health", (c) => c.json({ ok: true, backend: "local-drizzle" }));

// ── menu ──────────────────────────────────────────────────────────────────
app.get("/menu/categories", async (c) => {
  const rows = await db
    .select()
    .from(categories)
    .where(eq(categories.isActive, true))
    .orderBy(asc(categories.sortOrder));
  return c.json(rows);
});

app.get("/menu/items", async (c) => {
  const onlyAvailable = c.req.query("available") === "true";
  const query = db.select().from(menuItems).orderBy(asc(menuItems.sortOrder));
  if (onlyAvailable) {
    const rows = await db
      .select()
      .from(menuItems)
      .where(eq(menuItems.isAvailable, true))
      .orderBy(asc(menuItems.sortOrder));
    return c.json(rows);
  }
  const rows = await query;
  return c.json(rows);
});

app.get("/menu/items/:id", async (c) => {
  const id = c.req.param("id");
  const [item] = await db
    .select()
    .from(menuItems)
    .where(eq(menuItems.id, id))
    .limit(1);
  if (!item) return c.json({ error: "not found" }, 404);
  return c.json(item);
});

app.patch("/menu/items/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  await db.update(menuItems).set(body).where(eq(menuItems.id, id));
  const [updated] = await db
    .select()
    .from(menuItems)
    .where(eq(menuItems.id, id))
    .limit(1);
  return c.json(updated);
});

// ── orders / board ────────────────────────────────────────────────────────
app.get("/orders/board", async (c) => {
  const typeFilter = c.req.query("type");
  const cond = and(
    eq(customerOrders.status, "submitted"),
    typeFilter ? eq(customerOrders.orderType, typeFilter as any) : undefined,
  );
  const orders = await db
    .select()
    .from(customerOrders)
    .where(cond ? and(cond) : eq(customerOrders.status, "submitted"))
    .orderBy(asc(customerOrders.dueAt));
  return c.json(orders);
});

app.get("/orders", async (c) => {
  const status = c.req.query("status");
  const sessionId = c.req.query("sessionId");
  const conditions = [];
  if (status) conditions.push(eq(customerOrders.status, status as any));
  if (sessionId) conditions.push(eq(customerOrders.sessionId, sessionId));
  const orders = await db
    .select()
    .from(customerOrders)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(customerOrders.createdAt));
  return c.json(orders);
});

app.post("/orders", async (c) => {
  const body = await c.req.json();
  const id = body.id ?? crypto.randomUUID();
  await db.insert(customerOrders).values({ ...body, id, status: body.status ?? "active" });
  const [order] = await db
    .select()
    .from(customerOrders)
    .where(eq(customerOrders.id, id))
    .limit(1);
  return c.json(order, 201);
});

app.get("/orders/:id", async (c) => {
  const id = c.req.param("id");
  const [order] = await db
    .select()
    .from(customerOrders)
    .where(eq(customerOrders.id, id))
    .limit(1);
  if (!order) return c.json({ error: "not found" }, 404);
  return c.json(order);
});

app.patch("/orders/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  await db
    .update(customerOrders)
    .set({ ...body, updatedAt: Date.now() })
    .where(eq(customerOrders.id, id));
  const [updated] = await db
    .select()
    .from(customerOrders)
    .where(eq(customerOrders.id, id))
    .limit(1);
  return c.json(updated);
});

// ── tables / seating ───────────────────────────────────────────────────────
app.get("/seating/floors", async (c) => {
  const rows = await db
    .select()
    .from(floorPlans)
    .where(eq(floorPlans.isActive, true))
    .orderBy(asc(floorPlans.level));
  return c.json(rows);
});

app.get("/seating/tables", async (c) => {
  const rows = await db
    .select()
    .from(tables)
    .where(eq(tables.isActive, true))
    .orderBy(asc(tables.label));
  return c.json(rows);
});

app.get("/seating/qr-codes", async (c) => {
  const rows = await db.select().from(qrCodes).orderBy(asc(qrCodes.label));
  return c.json(rows);
});

// ── reservations ──────────────────────────────────────────────────────────
app.get("/reservations", async (c) => {
  const date = c.req.query("date");
  const { reservations } = await import("@fulala/local-db");
  const rows = date
    ? await db.select().from(reservations).where(eq(reservations.date, date))
    : await db.select().from(reservations).orderBy(desc(reservations.createdAt));
  return c.json(rows);
});

// ── ledger ────────────────────────────────────────────────────────────────
app.get("/ledger/:orderId", async (c) => {
  const orderId = c.req.param("orderId");
  const events = await db
    .select()
    .from(orderLedger)
    .where(eq(orderLedger.orderId, orderId))
    .orderBy(asc(orderLedger.seq));
  return c.json(events);
});

// ── counters ──────────────────────────────────────────────────────────────
app.get("/orders/counter/:dayKey", async (c) => {
  const dayKey = c.req.param("dayKey");
  const [counter] = await db
    .select()
    .from(orderCounters)
    .where(and(eq(orderCounters.dayKey, dayKey), eq(orderCounters.channel, "main")))
    .limit(1);
  return c.json(counter ?? { dayKey, channel: "main", next: 1 });
});
