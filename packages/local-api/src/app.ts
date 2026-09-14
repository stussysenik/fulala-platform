import { Hono } from "hono";
import {
  db,
  eq, and, desc, asc,
  generateQrToken, pragueDayKey,
  categories, menuItems, customerOrders, tables, floorPlans, qrCodes,
  tableSessions, orderLedger, orderCounters, reservations,
} from "@fulala/local-db";

// ── response shaping ────────────────────────────────────────────────────────
// Convert snake_case DB rows to camelCase docs so the UI (written for Convex)
// reads them unchanged. Adds `_id` (Convex convention) alongside `id`.

function camel(s: string): string {
  return s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

function shape(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[camel(k)] = v;
  }
  if (out.id !== undefined && out._id === undefined) out._id = out.id;
  return out;
}

function shapeAll(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  return rows.map(shape);
}

// ── QR generation helper (shared by single + bulk) ─────────────────────────
async function issueQrForTable(tableId: string): Promise<{ id: string; token: string } | null> {
  const [table] = await db.select().from(tables).where(eq(tables.id, tableId)).limit(1);
  if (!table) return null;

  const now = Date.now();
  const active = await db
    .select()
    .from(qrCodes)
    .where(and(eq(qrCodes.tableId, tableId), eq(qrCodes.isActive, true)));
  let maxVersion = 0;
  for (const code of active) {
    maxVersion = Math.max(maxVersion, code.version);
    await db.update(qrCodes).set({ isActive: false, rotatedAt: now }).where(eq(qrCodes.id, code.id));
  }

  const id = crypto.randomUUID();
  await db.insert(qrCodes).values({
    id,
    token: generateQrToken(),
    tableId,
    label: table.label,
    version: maxVersion + 1,
    isActive: true,
    scansCount: 0,
    createdAt: now,
  });
  await db.update(tables).set({ activeQrCodeId: id, updatedAt: now }).where(eq(tables.id, tableId));
  return { id, token: "" };
}

export const app = new Hono();

// ── health ─────────────────────────────────────────────────────────────────
app.get("/health", (c) => c.json({ ok: true, backend: "local-drizzle" }));

// ── menu ──────────────────────────────────────────────────────────────────
app.get("/menu/categories", async (c) => {
  const rows = await db.select().from(categories).orderBy(asc(categories.sortOrder));
  return c.json(shapeAll(rows));
});

app.get("/menu/items", async (c) => {
  const onlyAvailable = c.req.query("available") === "true";
  const rows = onlyAvailable
    ? await db.select().from(menuItems).where(eq(menuItems.isAvailable, true)).orderBy(asc(menuItems.sortOrder))
    : await db.select().from(menuItems).orderBy(asc(menuItems.sortOrder));
  return c.json(shapeAll(rows));
});

app.get("/menu/full", async (c) => {
  const cats = await db.select().from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.sortOrder));
  const items = await db.select().from(menuItems);
  return c.json(
    cats.map((cat) => ({
      ...shape(cat),
      items: items
        .filter((i) => i.categoryId === cat.id)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map(shape),
    })),
  );
});

app.get("/menu/items/:id", async (c) => {
  const [item] = await db.select().from(menuItems).where(eq(menuItems.id, c.req.param("id"))).limit(1);
  return item ? c.json(shape(item)) : c.json({ error: "not found" }, 404);
});

app.post("/menu/categories", async (c) => {
  const body = await c.req.json();
  const id = body.id ?? crypto.randomUUID();
  await db.insert(categories).values({
    id,
    name: body.name,
    displayName: body.displayName,
    displayNameLocal: body.displayNameLocal ?? null,
    subtitle: body.subtitle ?? null,
    sortOrder: body.sortOrder ?? 0,
    isActive: body.isActive ?? true,
  });
  const [created] = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
  return c.json(shape(created), 201);
});

app.post("/menu/items", async (c) => {
  const body = await c.req.json();
  const id = body.id ?? crypto.randomUUID();
  const now = Date.now();
  await db.insert(menuItems).values({
    id,
    name: body.name,
    description: body.description ?? null,
    descriptionLocal: body.descriptionLocal ?? null,
    price: body.price,
    categoryId: body.categoryId,
    isAvailable: body.isAvailable ?? true,
    sortOrder: body.sortOrder ?? 0,
    addedAt: now,
    lastModifiedAt: now,
    modificationCount: 0,
    imageUrl: body.imageUrl ?? null,
    imageStorageId: body.imageStorageId ?? null,
    nameLocal: body.nameLocal ?? null,
    nameChinese: body.nameChinese ?? null,
    signatureEmoji: body.signatureEmoji ?? null,
    allergenNumbers: body.allergenNumbers ? JSON.stringify(body.allergenNumbers) : null,
    allergenCodes: body.allergenCodes ? JSON.stringify(body.allergenCodes) : null,
    quantity: body.quantity ?? null,
    size: body.size ? JSON.stringify(body.size) : null,
    isSweet: body.isSweet ?? false,
    isFeatured: body.isFeatured ?? false,
    isGlutenFree: body.isGlutenFree ?? false,
    priceTiers: body.priceTiers ? JSON.stringify(body.priceTiers) : null,
    itemCode: body.itemCode ?? null,
    servingStyle: body.servingStyle ?? null,
    productionMethod: body.productionMethod ?? null,
    dietaryTags: body.dietaryTags ? JSON.stringify(body.dietaryTags) : null,
    optionGroups: body.optionGroups ? JSON.stringify(body.optionGroups) : null,
    drinkOptions: body.drinkOptions ? JSON.stringify(body.drinkOptions) : null,
  });
  const [created] = await db.select().from(menuItems).where(eq(menuItems.id, id)).limit(1);
  return c.json(shape(created), 201);
});

app.patch("/menu/items/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  const now = Date.now();

  const patch: Record<string, unknown> = { lastModifiedAt: now };
  for (const [k, v] of Object.entries(body)) {
    if (v === undefined || k === "id") continue;
    if (
      ["allergenNumbers", "allergenCodes", "dietaryTags", "priceTiers",
       "optionGroups", "drinkOptions", "size"].includes(k)
    ) {
      patch[k] = v === null ? null : JSON.stringify(v);
    } else {
      patch[k] = v;
    }
  }

  const [existing] = await db.select().from(menuItems).where(eq(menuItems.id, id)).limit(1);
  if (existing) patch.modificationCount = (existing.modificationCount ?? 0) + 1;

  await db.update(menuItems).set(patch).where(eq(menuItems.id, id));
  const [updated] = await db.select().from(menuItems).where(eq(menuItems.id, id)).limit(1);
  return c.json(shape(updated));
});

app.post("/menu/items/:id/toggle", async (c) => {
  const id = c.req.param("id");
  const [existing] = await db.select().from(menuItems).where(eq(menuItems.id, id)).limit(1);
  if (!existing) return c.json({ error: "not found" }, 404);
  const now = Date.now();
  await db
    .update(menuItems)
    .set({
      isAvailable: !existing.isAvailable,
      lastModifiedAt: now,
      modificationCount: (existing.modificationCount ?? 0) + 1,
    })
    .where(eq(menuItems.id, id));
  const [updated] = await db.select().from(menuItems).where(eq(menuItems.id, id)).limit(1);
  return c.json(shape(updated));
});

app.delete("/menu/items/:id", async (c) => {
  const id = c.req.param("id");
  await db.delete(menuItems).where(eq(menuItems.id, id));
  return c.json({ deleted: true, id });
});

// ── seating / floor plans ──────────────────────────────────────────────────
app.get("/seating/floors", async (c) => {
  const rows = await db.select().from(floorPlans).where(eq(floorPlans.isActive, true)).orderBy(asc(floorPlans.level));
  return c.json(shapeAll(rows));
});

app.get("/seating/tables", async (c) => {
  const rows = await db.select().from(tables).where(eq(tables.isActive, true)).orderBy(asc(tables.label));
  return c.json(shapeAll(rows));
});

// Seed Fulala's real seating: 2nd floor (9 tables) + top floor (3 tables).
app.post("/seating/seed", async (c) => {
  const existing = await db.select().from(floorPlans).limit(1);
  if (existing.length > 0) return c.json({ skipped: true, reason: "already seeded" });

  const now = Date.now();
  const [floor2] = await db.insert(floorPlans).values({
    id: crypto.randomUUID(), name: "2. patro", level: 2, width: 640, height: 640,
    isActive: true, createdAt: now, updatedAt: now,
  }).returning();
  const [floorTop] = await db.insert(floorPlans).values({
    id: crypto.randomUUID(), name: "Horní patro", level: 3, width: 640, height: 360,
    isActive: true, createdAt: now, updatedAt: now,
  }).returning();

  for (let i = 1; i <= 9; i++) {
    const idx = i - 1;
    await db.insert(tables).values({
      id: crypto.randomUUID(), label: `2-${i}`, floorId: floor2.id, capacity: 4,
      position: JSON.stringify({ x: 40 + (idx % 3) * 180, y: 40 + Math.floor(idx / 3) * 160, width: 120, height: 120, rotation: 0 }),
      shape: "round", status: "available", isActive: true, createdAt: now, updatedAt: now,
    });
  }
  for (let i = 1; i <= 3; i++) {
    const idx = i - 1;
    await db.insert(tables).values({
      id: crypto.randomUUID(), label: `3-${i}`, floorId: floorTop.id, capacity: 4,
      position: JSON.stringify({ x: 40 + (idx % 3) * 180, y: 40 + Math.floor(idx / 3) * 160, width: 120, height: 120, rotation: 0 }),
      shape: "round", status: "available", isActive: true, createdAt: now, updatedAt: now,
    });
  }
  return c.json({ skipped: false, floors: 2, tables: 12 });
});

app.post("/seating/tables", async (c) => {
  const body = await c.req.json();
  const now = Date.now();
  const id = crypto.randomUUID();
  await db.insert(tables).values({
    id, label: body.label, floorId: body.floorId, capacity: body.capacity ?? 4,
    position: JSON.stringify(body.position ?? { x: 40, y: 40, width: 120, height: 120 }),
    shape: body.shape ?? "round", status: "available", isActive: true, createdAt: now, updatedAt: now,
  });
  const [created] = await db.select().from(tables).where(eq(tables.id, id)).limit(1);
  return c.json(shape(created), 201);
});

// ── QR codes ───────────────────────────────────────────────────────────────
app.get("/seating/qr-codes", async (c) => {
  const onlyActive = c.req.query("active") === "true";
  const rows = onlyActive
    ? await db.select().from(qrCodes).where(eq(qrCodes.isActive, true))
    : await db.select().from(qrCodes);
  return c.json(shapeAll(rows).sort((a, b) => String(a.label).localeCompare(String(b.label), "cs")));
});

app.post("/seating/tables/:tableId/qr", async (c) => {
  const result = await issueQrForTable(c.req.param("tableId"));
  if (!result) return c.json({ error: "table not found" }, 404);
  const [created] = await db.select().from(qrCodes).where(eq(qrCodes.id, result.id)).limit(1);
  return c.json(shape(created), 201);
});

app.post("/seating/qr/bulk", async (c) => {
  const allTables = await db.select().from(tables).where(eq(tables.isActive, true));
  let created = 0;
  for (const t of allTables) {
    if (!t.activeQrCodeId) {
      const r = await issueQrForTable(t.id);
      if (r) created++;
    }
  }
  return c.json({ created, total: allTables.length });
});

app.post("/seating/qr/:id/rotate", async (c) => {
  const id = c.req.param("id");
  const [code] = await db.select().from(qrCodes).where(eq(qrCodes.id, id)).limit(1);
  if (!code) return c.json({ error: "not found" }, 404);

  const now = Date.now();
  await db.update(qrCodes).set({ isActive: false, rotatedAt: now }).where(eq(qrCodes.id, id));
  const newId = crypto.randomUUID();
  await db.insert(qrCodes).values({
    id: newId, token: generateQrToken(), tableId: code.tableId, label: code.label,
    version: code.version + 1, isActive: true, scansCount: 0, createdAt: now,
  });
  await db.update(tables).set({ activeQrCodeId: newId, updatedAt: now }).where(eq(tables.id, code.tableId!));
  const [created] = await db.select().from(qrCodes).where(eq(qrCodes.id, newId)).limit(1);
  return c.json(shape(created));
});

app.post("/seating/qr/:id/deactivate", async (c) => {
  const id = c.req.param("id");
  const [code] = await db.select().from(qrCodes).where(eq(qrCodes.id, id)).limit(1);
  if (!code) return c.json({ error: "not found" }, 404);

  const now = Date.now();
  await db.update(qrCodes).set({ isActive: false, rotatedAt: now }).where(eq(qrCodes.id, id));
  const [table] = await db.select().from(tables).where(eq(tables.id, code.tableId!)).limit(1);
  if (table && table.activeQrCodeId === id) {
    await db.update(tables).set({ activeQrCodeId: null, updatedAt: now }).where(eq(tables.id, code.tableId!));
  }
  return c.json({ deactivated: true, id });
});

app.get("/seating/resolve/:token", async (c) => {
  const token = c.req.param("token");
  const [code] = await db.select().from(qrCodes).where(eq(qrCodes.token, token)).limit(1);
  if (!code || !code.isActive) return c.json({ valid: false });
  const [table] = await db.select().from(tables).where(eq(tables.id, code.tableId!)).limit(1);
  if (!table || !table.isActive) return c.json({ valid: false });
  return c.json({ valid: true, tableId: table.id, label: table.label, capacity: table.capacity });
});

app.post("/seating/open-session", async (c) => {
  const { token } = await c.req.json();
  const [code] = await db.select().from(qrCodes).where(eq(qrCodes.token, token)).limit(1);
  if (!code || !code.isActive) return c.json({ valid: false, reason: "This code is not currently valid." });
  const [table] = await db.select().from(tables).where(eq(tables.id, code.tableId!)).limit(1);
  if (!table || !table.isActive) return c.json({ valid: false, reason: "This table is not available." });

  const now = Date.now();
  await db.update(qrCodes).set({ scansCount: code.scansCount + 1, lastScannedAt: now }).where(eq(qrCodes.id, code.id));

  const [open] = await db.select().from(tableSessions)
    .where(and(eq(tableSessions.tableId, table.id), eq(tableSessions.status, "open"))).limit(1);
  if (open) {
    return c.json({ valid: true, sessionId: open.id, tableId: table.id, label: table.label, seq: open.seq, resumed: true });
  }

  const dayKey = pragueDayKey();
  const todays = await db.select().from(tableSessions)
    .where(and(eq(tableSessions.tableId, table.id), eq(tableSessions.dayKey, dayKey)));
  const seq = todays.length + 1;
  const sessionId = crypto.randomUUID();
  await db.insert(tableSessions).values({
    id: sessionId, tableId: table.id, dayKey, seq, openedViaToken: token, status: "open", openedAt: now,
  });
  await db.update(tables).set({ status: "occupied", updatedAt: now }).where(eq(tables.id, table.id));
  return c.json({ valid: true, sessionId, tableId: table.id, label: table.label, seq, resumed: false });
});

// ── orders / board ────────────────────────────────────────────────────────
app.get("/orders/board", async (c) => {
  const typeFilter = c.req.query("type");
  const baseCond = eq(customerOrders.status, "submitted");
  const cond = typeFilter
    ? and(baseCond, eq(customerOrders.orderType, typeFilter as "dine_in" | "preorder" | "delivery" | "retail"))
    : baseCond;
  const orders = await db.select().from(customerOrders).where(cond).orderBy(asc(customerOrders.dueAt));
  return c.json(shapeAll(orders));
});

app.get("/orders", async (c) => {
  const status = c.req.query("status");
  const sessionId = c.req.query("sessionId");
  const conditions = [];
  if (status) conditions.push(eq(customerOrders.status, status as "active" | "submitted" | "completed" | "cancelled"));
  if (sessionId) conditions.push(eq(customerOrders.sessionId, sessionId));
  const orders = await db.select().from(customerOrders).where(conditions.length ? and(...conditions) : undefined).orderBy(desc(customerOrders.createdAt));
  return c.json(shapeAll(orders));
});

app.post("/orders", async (c) => {
  const body = await c.req.json();
  const id = body.id ?? crypto.randomUUID();
  await db.insert(customerOrders).values({ ...body, id, status: body.status ?? "active" });
  const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, id)).limit(1);
  return c.json(shape(order), 201);
});

app.get("/orders/:id", async (c) => {
  const id = c.req.param("id");
  const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, id)).limit(1);
  return order ? c.json(shape(order)) : c.json({ error: "not found" }, 404);
});

app.patch("/orders/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  await db.update(customerOrders).set({ ...body, updatedAt: Date.now() }).where(eq(customerOrders.id, id));
  const [updated] = await db.select().from(customerOrders).where(eq(customerOrders.id, id)).limit(1);
  return c.json(shape(updated));
});

// ── reservations ──────────────────────────────────────────────────────────
app.get("/reservations", async (c) => {
  const date = c.req.query("date");
  const rows = date
    ? await db.select().from(reservations).where(eq(reservations.date, date))
    : await db.select().from(reservations).orderBy(desc(reservations.createdAt));
  return c.json(shapeAll(rows));
});

// ── ledger ────────────────────────────────────────────────────────────────
app.get("/ledger/:orderId", async (c) => {
  const events = await db.select().from(orderLedger).where(eq(orderLedger.orderId, c.req.param("orderId"))).orderBy(asc(orderLedger.seq));
  return c.json(shapeAll(events));
});

// ── counters ──────────────────────────────────────────────────────────────
app.get("/orders/counter/:dayKey", async (c) => {
  const dayKey = c.req.param("dayKey");
  const [counter] = await db.select().from(orderCounters)
    .where(and(eq(orderCounters.dayKey, dayKey), eq(orderCounters.channel, "main"))).limit(1);
  return c.json(counter ? shape(counter) : { dayKey, channel: "main", next: 1 });
});
