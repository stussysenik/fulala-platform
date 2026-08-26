import { query, mutation, internalMutation, type MutationCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { generateQrToken } from "./lib/ids";
import { requireRole, MANAGER_PLUS } from "./auth";
import { qrRotationEffect } from "./effect/qrRotationEffect";
import {
  DEFAULT_ROTATION_INTERVAL_MS,
  isValidInterval,
  shouldRotate,
  type ActiveCodeAge,
} from "../src/lib/qr/rotation";

type RotationReason = "scheduled" | "manual";

/** The table's current active code, or null when none was ever issued. */
async function activeCodeForTable(
  ctx: Pick<MutationCtx, "db">,
  tableId: Id<"tables">
): Promise<(ActiveCodeAge & { _id: string; version: number }) | null> {
  const active = await ctx.db
    .query("qrCodes")
    .withIndex("by_table", (q) => q.eq("tableId", tableId).eq("isActive", true))
    .collect();
  return active[0] ?? null;
}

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

/**
 * Mint a fresh crypto token for a table, binding it as the active code.
 *
 * Idempotent (qr-rotation): with `force: false` a call is a no-op while the
 * active code is younger than `intervalMs` — the existing code is returned and
 * nothing is written. `force: true` bypasses the interval (manual rotate now).
 * Only an actual mint writes a `qrRotationLog` row.
 *
 * Concurrency: this runs inside Convex's serializable transaction — the guard
 * read and the deactivate+insert are one atomic unit. A concurrent writer on
 * the same table makes this transaction's commit fail and retry, at which point
 * the guard sees the fresh (young) code and no-ops. Exactly one writer mints.
 */
async function issueForTable(
  ctx: MutationCtx,
  tableId: Id<"tables">,
  opts: { force?: boolean; reason: RotationReason; intervalMs?: number }
) {
  const intervalMs = opts.intervalMs ?? DEFAULT_ROTATION_INTERVAL_MS;
  if (!isValidInterval(intervalMs)) throw new Error(`invalid rotation interval: ${intervalMs}`);

  const table = await ctx.db.get(tableId);
  if (!table) throw new Error("table not found");

  // Idempotent guard: young code + not forced → return it untouched.
  const existing = await activeCodeForTable(ctx, tableId);
  if (!opts.force && existing) {
    if (!shouldRotate(existing, intervalMs, Date.now())) {
      return ctx.db.get(existing._id as Id<"qrCodes">);
    }
  }

  const prior = await activeCodeForTable(ctx, tableId);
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
  // Every actual mint logs — including a first issue (`previousCodeId` undefined);
  // the idempotent no-op path above returns without reaching this line.
  await ctx.db.insert("qrRotationLog", {
    tableId,
    previousCodeId: prior?._id as Id<"qrCodes"> | undefined,
    newCodeId: qrId,
    rotatedAt: now,
    reason: opts.reason,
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

/** Generate (or replace) the active code for one table. */
export const generateForTable = mutation({
  args: {
    tableId: v.id("tables"),
    token: v.optional(v.string()),
    intervalMs: v.optional(v.number()),
  },
  handler: async (ctx, { token, tableId, intervalMs }) => {
    await requireRole(ctx, token, MANAGER_PLUS);
    if (intervalMs !== undefined && !isValidInterval(intervalMs)) {
      throw new Error(`invalid rotation interval: ${intervalMs}`);
    }
    return issueForTable(ctx, tableId, { force: true, reason: "manual", intervalMs });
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
        await issueForTable(ctx, t._id, { reason: "manual" });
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
    return issueForTable(ctx, tableId, { force: true, reason: "manual" });
  },
});

/**
 * Rotate only if the active code is due (qr-rotation): the interval guard makes
 * this idempotent — a young code is returned untouched. The scheduled effect
 * and any "rotate all due" affordance go through here.
 */
export const rotateIfDue = mutation({
  args: {
    tableId: v.id("tables"),
    token: v.optional(v.string()),
    intervalMs: v.optional(v.number()),
  },
  handler: async (ctx, { token, tableId, intervalMs }) => {
    await requireRole(ctx, token, MANAGER_PLUS);
    return issueForTable(ctx, tableId, { force: false, reason: "scheduled", intervalMs });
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

/** Reactivate a previously deactivated code — binds it back as the table's active code. */
export const reactivate = mutation({
  args: { qrCodeId: v.id("qrCodes"), token: v.optional(v.string()) },
  handler: async (ctx, { token, qrCodeId }) => {
    await requireRole(ctx, token, MANAGER_PLUS);
    const code = await ctx.db.get(qrCodeId);
    if (!code || code.isActive) return;
    const table = await ctx.db.get(code.tableId);
    if (!table) return;
    await deactivateActiveForTable(ctx, table._id);
    const now = Date.now();
    await ctx.db.patch(qrCodeId, { isActive: true, rotatedAt: now });
    await ctx.db.patch(table._id, { activeQrCodeId: qrCodeId, updatedAt: now });
  },
});

/** List all codes (active + inactive) per table, for the provisioning dashboard. */
export const listAll = query({
  args: {},
  handler: async (ctx) => {
    const codes = await ctx.db.query("qrCodes").collect();
    return codes.sort((a, b) => a.label.localeCompare(b.label, "cs") || a.version - b.version);
  },
});

/**
 * Per-table rotation state for the /admin/qr-codes dashboard (qr-rotation):
 * every active table with its floor, label, and current code (if any), sorted by
 * floor level then label so the UI can group by floor. A null `code` means the
 * table has never been issued one (dashboard shows "issue").
 */
export const listForDashboard = query({
  args: {},
  handler: async (ctx) => {
    const [tables, floors] = await Promise.all([
      ctx.db.query("tables").withIndex("by_active", (q) => q.eq("isActive", true)).collect(),
      ctx.db.query("floorPlans").collect(),
    ]);
    const floorById = new Map(floors.map((f) => [f._id, f]));
    const rows = [];
    for (const t of tables) {
      const floor = floorById.get(t.floorId);
      const code = t.activeQrCodeId ? await ctx.db.get(t.activeQrCodeId) : null;
      rows.push({
        tableId: t._id,
        label: t.label,
        floorId: t.floorId,
        floorName: floor?.name ?? "—",
        floorLevel: floor?.level ?? 0,
        code: code ? { token: code.token, createdAt: code.createdAt } : null,
      });
    }
    rows.sort((a, b) => a.floorLevel - b.floorLevel || a.label.localeCompare(b.label, "cs"));
    return rows;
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

/**
 * Scheduled rotation pass (qr-rotation): rotate every active table whose code
 * has reached its interval. The interval guard inside `issueForTable` makes the
 * pass idempotent; the effect wrapper retries transient failures per table and
 * never aborts the whole run. Wired from crons.ts.
 */
export const rotateDueTables = internalMutation({
  args: {},
  handler: async (ctx) => {
    const tables = await ctx.db
      .query("tables")
      .withIndex("by_active", (q) => q.eq("isActive", true))
      .collect();
    return qrRotationEffect({
      listTables: async () =>
        Promise.all(
          tables.map(async (t) => ({
            id: t._id,
            activeCode: t.activeQrCodeId ? ((await ctx.db.get(t.activeQrCodeId)) ?? null) : null,
          }))
        ),
      rotateTable: (tableId) => issueForTable(ctx, tableId as Id<"tables">, { reason: "scheduled" }),
    });
  },
});
