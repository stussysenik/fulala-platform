import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { requireRole, MANAGER_PLUS, WAITER_PLUS } from "./auth";

/** All floors, ordered by level (2nd floor, then top floor). */
export const listFloors = query({
  args: {},
  handler: async (ctx) => {
    const floors = await ctx.db.query("floorPlans").collect();
    return floors.sort((a, b) => a.level - b.level);
  },
});

/** All tables with their floor, grouped for the seating view / dashboard. */
export const listTables = query({
  args: {},
  handler: async (ctx) => {
    const tables = await ctx.db.query("tables").collect();
    return tables.sort((a, b) => a.label.localeCompare(b.label, "cs"));
  },
});

export const getTable = query({
  args: { tableId: v.id("tables") },
  handler: async (ctx, { tableId }) => ctx.db.get(tableId),
});

/** Default rectangular grid position so seeded tables are laid out, not stacked. */
function gridPosition(index: number, perRow = 3) {
  const col = index % perRow;
  const row = Math.floor(index / perRow);
  return { x: 40 + col * 180, y: 40 + row * 160, width: 120, height: 120, rotation: 0 };
}

/**
 * Idempotent seed of Fulala's real seating: 2nd floor (9 tables) + top floor
 * (3 tables) = 12. Labels are human/staff-spoken and freely editable later.
 * Capacity defaults to 4 (parametric). Safe to run repeatedly — skips if seeded.
 */
/**
 * Canonical Fulala layout. Convergent: re-running adds only missing
 * floors/tables, never duplicates or destroys existing data.
 *  - 2. patro (downstairs): 20 tables
 *  - Horní patro (upstairs): 3 tables
 *  - Zahrada (garden): 5 tables
 */
const LAYOUT: { name: string; level: number; tables: string[] }[] = [
  { name: "2. patro", level: 2, tables: Array.from({ length: 20 }, (_, i) => `2-${i + 1}`) },
  { name: "Horní patro", level: 3, tables: Array.from({ length: 3 }, (_, i) => `3-${i + 1}`) },
  { name: "Zahrada", level: 1, tables: Array.from({ length: 5 }, (_, i) => `G-${i + 1}`) },
];

export const seedSeating = mutation({
  args: { token: v.optional(v.string()) },
  handler: async (ctx, { token }) => {
    await requireRole(ctx, token, MANAGER_PLUS);
    const now = Date.now();
    const floors = await ctx.db.query("floorPlans").collect();
    const tables = await ctx.db.query("tables").collect();
    const labels = new Set(tables.map((t) => t.label));

    let floorsAdded = 0, tablesAdded = 0;
    for (const spec of LAYOUT) {
      let floor = floors.find((f) => f.level === spec.level);
      if (!floor) {
        const id = await ctx.db.insert("floorPlans", {
          name: spec.name,
          level: spec.level,
          width: 640,
          height: 640,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });
        const created = await ctx.db.get(id);
        if (!created) continue;
        floor = created;
        floors.push(floor);
        floorsAdded++;
      }
      const base = tables.filter((t) => t.floorId === floor!._id).length;
      for (let i = 0; i < spec.tables.length; i++) {
        const label = spec.tables[i];
        if (labels.has(label)) continue;
        await ctx.db.insert("tables", {
          label,
          floorId: floor!._id,
          capacity: 4,
          position: gridPosition(base + i),
          shape: "round",
          status: "available",
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });
        labels.add(label);
        tablesAdded++;
      }
    }

    return { floorsAdded, tablesAdded, totalFloors: floors.length, totalTables: tables.length + tablesAdded };
  },
});

/** Create a single table (admin floor-plan editor). */
export const createTable = mutation({
  args: {
    token: v.optional(v.string()),
    label: v.string(),
    floorId: v.id("floorPlans"),
    capacity: v.number(),
    shape: v.union(v.literal("round"), v.literal("square"), v.literal("rectangle")),
    position: v.object({
      x: v.number(),
      y: v.number(),
      width: v.number(),
      height: v.number(),
      rotation: v.optional(v.number()),
    }),
  },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const { token: _token, ...data } = args;
    const now = Date.now();
    return ctx.db.insert("tables", {
      ...data,
      status: "available",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
  },
});

/** Patch editable table fields (capacity is parametric/extendable). */
export const updateTable = mutation({
  args: {
    token: v.optional(v.string()),
    tableId: v.id("tables"),
    label: v.optional(v.string()),
    capacity: v.optional(v.number()),
    shape: v.optional(
      v.union(v.literal("round"), v.literal("square"), v.literal("rectangle"))
    ),
    position: v.optional(
      v.object({
        x: v.number(),
        y: v.number(),
        width: v.number(),
        height: v.number(),
        rotation: v.optional(v.number()),
      })
    ),
  },
  handler: async (ctx, { token, tableId, ...patch }) => {
    await requireRole(ctx, token, MANAGER_PLUS);
    const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    await ctx.db.patch(tableId, { ...clean, updatedAt: Date.now() });
  },
});

/**
 * Remove a table from a floor. Refused if the table still has an active QR
 * code or an open session — those must be closed/deactivated first so a live
 * guest is never orphaned. The UI warns before calling, but the server is the
 * authority (a client-only delete would reappear on refresh and leak into the QR
 * grid). MANAGER_PLUS.
 */
export const deleteTable = mutation({
  args: {
    token: v.optional(v.string()),
    tableId: v.id("tables"),
  },
  handler: async (ctx, { token, tableId }) => {
    await requireRole(ctx, token, MANAGER_PLUS);
    const activeCode = await ctx.db
      .query("qrCodes")
      .withIndex("by_table", (q) => q.eq("tableId", tableId))
      .filter((q) => q.eq(q.field("isActive"), true))
      .first();
    if (activeCode) throw new Error("Table has an active QR code — deactivate it first.");
    const openSession = await ctx.db
      .query("tableSessions")
      .withIndex("by_table", (q) => q.eq("tableId", tableId))
      .filter((q) => q.eq(q.field("status"), "open"))
      .first();
    if (openSession) throw new Error("Table has an open session — close it first.");
    await ctx.db.delete(tableId);
  },
});

/** Immutable status transition (available/occupied/reserved/cleaning). */
export const setTableStatus = mutation({
  args: {
    token: v.optional(v.string()),
    tableId: v.id("tables"),
    status: v.union(
      v.literal("available"),
      v.literal("occupied"),
      v.literal("reserved"),
      v.literal("cleaning")
    ),
  },
  handler: async (ctx, { token, tableId, status }) => {
    await requireRole(ctx, token, WAITER_PLUS);
    await ctx.db.patch(tableId, { status, updatedAt: Date.now() });
  },
});
