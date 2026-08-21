import { query, mutation, type MutationCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { generateQrToken } from "./lib/ids";
import { requireRole, MANAGER_PLUS } from "./auth";

/** Deactivate the current active code (if any) for a table. Returns prior version. */
async function deactivateActiveForTable(ctx: MutationCtx, tableId: Id<"tables">): Promise<number> {
  const active = await ctx.db
    .query("qrCodes")
    .withIndex("by_table", (q) => q.eq("tableId", tableId).eq("isActive", true))
    .collect();
  let maxVersion = 0;
  const now = Date.now();
  for (const code of active) {
    maxVersion = Math.max(maxVersion, code.version);
    await ctx.db.patch(code._id, { isActive: false, rotatedAt: now });
  }
  return maxVersion;
}

/** Internal: mint a fresh crypto token for a table, binding it as the active code. */
async function issueForTable(ctx: MutationCtx, tableId: Id<"tables">) {
  const table = await ctx.db.get(tableId);
  if (!table) throw new Error("table not found");
  const priorVersion = await deactivateActiveForTable(ctx, tableId);
  const now = Date.now();
  const qrId = await ctx.db.insert("qrCodes", {
    token: generateQrToken(),
    tableId,
    label: table.label,
    version: priorVersion + 1,
    isActive: true,
    scansCount: 0,
    createdAt: now,
  });
  await ctx.db.patch(tableId, { activeQrCodeId: qrId, updatedAt: now });
  const created = await ctx.db.get(qrId);
  return created!;
}

/** List active codes with their table, for the control-center dashboard. */
export const listActive = query({
  args: {},
  handler: async (ctx) => {
    const codes = await ctx.db
      .query("qrCodes")
      .withIndex("by_active", (q) => q.eq("isActive", true))
      .collect();
    return codes.sort((a, b) => a.label.localeCompare(b.label, "cs"));
  },
});

/**
 * Latest code per table (active or not), so the management UI can show every
 * spot's QR state. A table whose code was deactivated still has a "current"
 * code that can be turned back on — it does not vanish from the view. Results
 * are the highest-version code for each table, sorted by label.
 */
export const listAll = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("qrCodes").collect();
    const byTable = new Map<string, (typeof all)[number]>();
    for (const code of all) {
      const prev = byTable.get(code.tableId);
      if (!prev || code.version > prev.version) byTable.set(code.tableId, code);
    }
    return [...byTable.values()].sort((a, b) => a.label.localeCompare(b.label, "cs"));
  },
});

/** Generate (or replace) the active code for one table. */
export const generateForTable = mutation({
  args: { tableId: v.id("tables"), token: v.optional(v.string()) },
  handler: async (ctx, { token, tableId }) => {
    await requireRole(ctx, token, MANAGER_PLUS);
    return issueForTable(ctx, tableId);
  },
});

/** Bulk-provision: one active code per active table that lacks one. */
export const bulkGenerate = mutation({
  args: { token: v.optional(v.string()) },
  handler: async (ctx, { token }) => {
    await requireRole(ctx, token, MANAGER_PLUS);
    const tables = await ctx.db
      .query("tables")
      .withIndex("by_active", (q) => q.eq("isActive", true))
      .collect();
    let created = 0;
    for (const t of tables) {
      if (!t.activeQrCodeId) {
        await issueForTable(ctx, t._id);
        created++;
      }
    }
    return { created, scanned: tables.length };
  },
});

/** Rotate: invalidate the current code, issue a new one (scans of old stop working). */
export const rotate = mutation({
  args: { tableId: v.id("tables"), token: v.optional(v.string()) },
  handler: async (ctx, { token, tableId }) => {
    await requireRole(ctx, token, MANAGER_PLUS);
    return issueForTable(ctx, tableId);
  },
});

/** Deactivate a code (no new sessions); scan history is retained. */
export const deactivate = mutation({
  args: { qrCodeId: v.id("qrCodes"), token: v.optional(v.string()) },
  handler: async (ctx, { token, qrCodeId }) => {
    await requireRole(ctx, token, MANAGER_PLUS);
    const code = await ctx.db.get(qrCodeId);
    if (!code) return;
    await ctx.db.patch(qrCodeId, { isActive: false, rotatedAt: Date.now() });
    const table = await ctx.db.get(code.tableId);
    if (table && table.activeQrCodeId === qrCodeId) {
      await ctx.db.patch(code.tableId, { activeQrCodeId: undefined, updatedAt: Date.now() });
    }
  },
});

/**
 * Reactivate a deactivated code — flip it back to active so scans work again.
 * Refuses if the table already has a *different* active code (deactivate that
 * first). The code's token is unchanged, so a printed sticker keeps working.
 */
export const reactivate = mutation({
  args: { qrCodeId: v.id("qrCodes"), token: v.optional(v.string()) },
  handler: async (ctx, { token, qrCodeId }) => {
    await requireRole(ctx, token, MANAGER_PLUS);
    const code = await ctx.db.get(qrCodeId);
    if (!code || code.isActive) return;
    const active = await ctx.db
      .query("qrCodes")
      .withIndex("by_table", (q) => q.eq("tableId", code.tableId).eq("isActive", true))
      .first();
    if (active && active._id !== qrCodeId) {
      throw new Error("Table already has an active code — deactivate it first.");
    }
    await ctx.db.patch(qrCodeId, { isActive: true, rotatedAt: undefined });
    await ctx.db.patch(code.tableId, { activeQrCodeId: qrCodeId, updatedAt: Date.now() });
  },
});

/**
 * Resolve a scanned token to its table (read-only, for the guest landing page).
 * Inactive/rotated/unknown tokens return { valid: false } — they cannot order.
 */
export const resolveToken = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const code = await ctx.db
      .query("qrCodes")
      .withIndex("by_token", (q) => q.eq("token", token))
      .unique();
    if (!code || !code.isActive) return { valid: false as const };
    const table = await ctx.db.get(code.tableId);
    if (!table || !table.isActive) return { valid: false as const };
    return {
      valid: true as const,
      tableId: table._id,
      label: table.label,
      capacity: table.capacity,
    };
  },
});
