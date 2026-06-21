/**
 * Server-side helpers shared across mutations/queries — NOT registered Convex
 * functions, just plain `ctx`-taking functions. This is where the backend meets
 * @fulala/domain: every place money is computed or an order is recomputed funnels
 * through here, so the pure pricing/VAT rules are applied in exactly one way.
 */
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { cents } from "@fulala/domain";
import type { PricedLine, VatConfig, VatMode } from "@fulala/domain";
import { DEFAULT_VAT, priceLine } from "@fulala/domain";
import { pragueDayKey } from "@fulala/domain";

/** The current VAT regime — the singleton row, or the canonical 12% default. */
export async function getVat(ctx: QueryCtx): Promise<VatConfig> {
  const row = await ctx.db
    .query("vatConfig")
    .withIndex("by_key", (q) => q.eq("key", "singleton"))
    .unique();
  return row ? { rateBps: row.rateBps, mode: row.mode } : DEFAULT_VAT;
}

/** Prague-local day key for "now" — daily order numbers + reporting buckets. */
export function todayKey(): string {
  return pragueDayKey(Date.now());
}

/**
 * Resolve a per-day order sequence inside the calling transaction. Convex
 * serializes writes, so the read-increment-write is race-free; two concurrent
 * orders can't collide on a number.
 */
export async function nextOrderNumber(
  ctx: MutationCtx,
  dayKey: string,
): Promise<string> {
  const key = `seq:${dayKey}`;
  const row = await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
  const next = ((row?.value as number | undefined) ?? 0) + 1;
  if (row) await ctx.db.patch(row._id, { value: next, updatedAt: Date.now() });
  else await ctx.db.insert("settings", { key, value: next, updatedAt: Date.now() });
  return String(next).padStart(3, "0");
}

/** O(1) daily rollup patch — keeps `getStats` off a full-table scan (F6). */
export async function bumpDailyStats(
  ctx: MutationCtx,
  dayKey: string,
  delta: { orders?: number; gross?: number; tax?: number },
): Promise<void> {
  const row = await ctx.db
    .query("dailyStats")
    .withIndex("by_day", (q) => q.eq("dayKey", dayKey))
    .unique();
  const d = { orders: delta.orders ?? 0, gross: delta.gross ?? 0, tax: delta.tax ?? 0 };
  if (row) {
    await ctx.db.patch(row._id, {
      orderCount: row.orderCount + d.orders,
      grossTotal: row.grossTotal + d.gross,
      taxTotal: row.taxTotal + d.tax,
    });
  } else {
    await ctx.db.insert("dailyStats", {
      dayKey,
      orderCount: d.orders,
      grossTotal: d.gross,
      taxTotal: d.tax,
    });
  }
}

export interface PricedItem {
  unitPrice: number;
  selections: { groupKey: string; value: string; priceDelta: number }[];
  vatRateBps: number;
  lineSubtotal: number;
  lineTax: number;
  lineTotal: number;
}

/**
 * Price one cart line server-authoritatively: resolve the unit price (base or a
 * named tier) and each modifier's price delta from the MENU document — never
 * from client-sent prices — then run the pure {@link priceLine}. A modifier the
 * menu doesn't define is rejected, so a client can't invent a discount.
 */
export function priceItem(
  menuItem: Doc<"menuItems">,
  quantity: number,
  vat: VatConfig,
  opts: { tierLabel?: string; selections?: { groupKey: string; value: string }[] },
): PricedItem {
  let unit = menuItem.price;
  if (opts.tierLabel !== undefined) {
    const tier = (menuItem.priceTiers ?? []).find((t) => t.label === opts.tierLabel);
    if (!tier) throw new Error(`Unknown price tier "${opts.tierLabel}"`);
    unit = tier.price;
  }

  const selections: PricedItem["selections"] = [];
  for (const sel of opts.selections ?? []) {
    const group = (menuItem.optionGroups ?? []).find((g) => g.key === sel.groupKey);
    if (!group) throw new Error(`Unknown option group "${sel.groupKey}"`);
    const value = group.values.find((vv) => vv.value === sel.value);
    if (!value) throw new Error(`Unknown option "${sel.value}" in "${sel.groupKey}"`);
    selections.push({
      groupKey: sel.groupKey,
      value: sel.value,
      priceDelta: value.priceDelta ?? 0,
    });
  }

  const pl: PricedLine = {
    unitPrice: cents(unit),
    quantity,
    addOns: selections.map((s) => cents(s.priceDelta)),
  };
  if (menuItem.vatRateBps !== undefined) pl.vatRateBps = menuItem.vatRateBps;

  const line = priceLine(pl, vat);
  return {
    unitPrice: unit,
    selections,
    vatRateBps: line.vatRateBps,
    lineSubtotal: line.lineSubtotal,
    lineTax: line.lineTax,
    lineTotal: line.lineTotal,
  };
}

/**
 * Re-price one existing line at a new quantity, exactly (re-runs {@link
 * priceLine} from the snapshotted unit price + modifier deltas), instead of
 * scaling stored totals — so per-line VAT rounding stays correct.
 */
export function repriceLine(
  line: Doc<"orderItems">,
  quantity: number,
  mode: VatMode,
): { lineSubtotal: number; lineTax: number; lineTotal: number } {
  const pl: PricedLine = {
    unitPrice: cents(line.unitPrice),
    quantity,
    addOns: (line.selections ?? []).map((s) => cents(s.priceDelta)),
    vatRateBps: line.vatRateBps,
  };
  const t = priceLine(pl, { rateBps: line.vatRateBps, mode });
  return { lineSubtotal: t.lineSubtotal, lineTax: t.lineTax, lineTotal: t.lineTotal };
}

/** Re-sum an order's totals from its line rows — every write that changes lines
 * calls this, so the order doc and its lines never disagree on the receipt. */
export async function recomputeOrder(
  ctx: MutationCtx,
  orderId: Id<"orders">,
): Promise<{ subtotal: number; tax: number; total: number }> {
  const items = await ctx.db
    .query("orderItems")
    .withIndex("by_order", (q) => q.eq("orderId", orderId))
    .collect();
  let subtotal = 0;
  let tax = 0;
  let total = 0;
  for (const it of items) {
    subtotal += it.lineSubtotal;
    tax += it.lineTax;
    total += it.lineTotal;
  }
  await ctx.db.patch(orderId, { subtotal, tax, total });
  return { subtotal, tax, total };
}
