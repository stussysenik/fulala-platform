import { query, type MutationCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import {
  GENESIS_HASH,
  hashEvent,
  verifyChain,
  type LedgerAction,
  type LedgerRecord,
} from "../src/lib/domain/ledger";

/**
 * Append one event to the global tamper-evident order ledger.
 *
 * Reads the singleton chain head, links the new event to its hash, writes the
 * event, then advances the head — all in the caller's mutation transaction.
 * Concurrent appends contend on the single `ledgerHead` row, so Convex OCC
 * serializes them and the chain stays strictly linear. Call this from the
 * order-lifecycle mutations (create / add item / submit / kitchen / complete).
 *
 * Every payload is stamped with the order's `orderType` here rather than at the
 * twelve call sites, so history can be read per channel without joining back to
 * a mutable order row. A payload that already names a type wins — `created`
 * writes the type it just validated, before the row is readable.
 */
export async function appendLedgerEvent(
  ctx: MutationCtx,
  event: {
    orderId: Id<"customerOrders">;
    action: LedgerAction;
    summary: string;
    payload: Record<string, unknown>;
  },
): Promise<void> {
  const order = await ctx.db.get(event.orderId);
  const payload =
    "orderType" in event.payload
      ? event.payload
      : { ...event.payload, orderType: order?.orderType ?? "dine_in" };
  const head = await ctx.db.query("ledgerHead").unique();
  const prevHash = head?.hash ?? GENESIS_HASH;
  const seq = (head?.seq ?? 0) + 1;
  const core = {
    seq,
    orderId: event.orderId as string,
    action: event.action,
    summary: event.summary,
    payload,
    prevHash,
    at: Date.now(),
  };
  const hash = await hashEvent(core);
  await ctx.db.insert("orderLedger", { ...core, orderId: event.orderId, hash });
  if (head) await ctx.db.patch(head._id, { seq, hash });
  else await ctx.db.insert("ledgerHead", { seq, hash });
}

/** The readable revision timeline for one order (oldest first) — the chip's detail view. */
export const historyForOrder = query({
  args: { orderId: v.id("customerOrders") },
  handler: async (ctx, { orderId }) => {
    const events = await ctx.db
      .query("orderLedger")
      .withIndex("by_order", (q) => q.eq("orderId", orderId))
      .collect();
    return events
      .sort((a, b) => a.seq - b.seq)
      .map((e) => ({
        seq: e.seq,
        action: e.action,
        summary: e.summary,
        at: e.at,
        hash: e.hash,
      }));
  },
});

/** Compact provenance for the chip: how many recorded steps, when, and the head hash. */
export const provenance = query({
  args: { orderId: v.id("customerOrders") },
  handler: async (ctx, { orderId }) => {
    const events = await ctx.db
      .query("orderLedger")
      .withIndex("by_order", (q) => q.eq("orderId", orderId))
      .collect();
    if (events.length === 0) {
      return { eventCount: 0, firstAt: null, lastAt: null, headHash: null };
    }
    const sorted = events.sort((a, b) => a.seq - b.seq);
    const last = sorted[sorted.length - 1];
    return {
      eventCount: sorted.length,
      firstAt: sorted[0].at,
      lastAt: last.at,
      headHash: last.hash,
    };
  },
});

/**
 * Walk the entire chain and prove it is intact — the integrity check behind the
 * "verified" badge. Returns ok through the full length, or the first break.
 */
export const verify = query({
  args: {},
  handler: async (ctx) => {
    const events = await ctx.db.query("orderLedger").withIndex("by_seq").collect();
    return verifyChain(events as unknown as LedgerRecord[]);
  },
});
