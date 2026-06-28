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
export const seedSeating = mutation({
  args: { token: v.optional(v.string()) },
  handler: async (ctx, { token }) => {
    await requireRole(ctx, token, MANAGER_PLUS);
    const existing = await ctx.db.query("floorPlans").collect();
    if (existing.length > 0) {
      return { skipped: true, reason: "already seeded", floors: existing.length };
    }
    const now = Date.now();

    const floor2 = await ctx.db.insert("floorPlans", {
      name: "2. patro",
      level: 2,
      width: 640,
      height: 640,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    const floorTop = await ctx.db.insert("floorPlans", {
      name: "Horní patro",
      level: 3,
      width: 640,
      height: 360,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    const make = async (floorId: Id<"floorPlans">, label: string, index: number) => {
      await ctx.db.insert("tables", {
        label,
        floorId,
        capacity: 4,
        position: gridPosition(index),
        shape: "round",
        status: "available",
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    };

    for (let i = 1; i <= 9; i++) await make(floor2, `2-${i}`, i - 1);
    for (let i = 1; i <= 3; i++) await make(floorTop, `3-${i}`, i - 1);

    return { skipped: false, floors: 2, tables: 12 };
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
