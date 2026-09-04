import { v } from "convex/values";
import { internalMutation } from "./_generated/server";

/**
 * One-shot data normalization: lift the hand-typed "signature ingredient" emoji
 * out of `nameLocal` into the structured `signatureEmoji` field, and clean the
 * leftover whitespace so the Czech name reads plainly.
 *
 * Why: on the rotated portrait TV signage the emoji was baked mid-string (e.g.
 * "…vepřovým 🐖 (S polévkou / Smažené)"), so it landed at a random line-wrap and
 * read as broken. A signature emoji is presentation, not part of the name — it
 * now lives in its own field and renders as one deliberate badge.
 *
 * Idempotent: once names are clean it matches nothing and no-ops. Run with
 *   npx convex run migrations:extractSignatureEmoji
 */

// A contiguous run of emoji, tolerating VS16 (️) and ZWJ (‍) joins.
const EMOJI_RE =
  /(?:\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*)+/gu;

export const extractSignatureEmoji = internalMutation({
  args: {},
  handler: async (ctx) => {
    const items = await ctx.db.query("menuItems").collect();
    const changed: { name: string; emoji: string }[] = [];

    for (const item of items) {
      const src = item.nameLocal;
      if (!src) continue;
      const matches = src.match(EMOJI_RE);
      if (!matches) continue;

      const emoji = matches.join("");
      const cleaned = src
        .replace(EMOJI_RE, "")
        .replace(/\s+\)/g, ")") // "Smažené )" → "Smažené)"
        .replace(/\(\s+/g, "(")
        .replace(/\s{2,}/g, " ")
        .trim();

      await ctx.db.patch(item._id, {
        nameLocal: cleaned,
        // Don't clobber a value staff may have already set deliberately.
        signatureEmoji: item.signatureEmoji || emoji,
      });
      changed.push({ name: cleaned, emoji });
    }

    return { scanned: items.length, changed: changed.length, items: changed };
  },
});

/**
 * Backfill the order-type spine onto every order that predates it.
 *
 * Every order in the table today entered by one route: a guest scanned the QR
 * on a table. So the correct value is not a guess — it is `dine_in`, eaten in,
 * due the moment it was placed. The existing `channel` column (`main|special`,
 * the daily-number sequence) is a different concept and is not touched.
 *
 * Idempotent: rows already carrying all three fields are skipped, so this is
 * safe to re-run and safe to run while orders are being taken. Run with
 *   npx convex run migrations:backfillOrderTypes
 * and re-run with `{ "check": true }` to assert nothing is left behind.
 */
export const backfillOrderTypes = internalMutation({
  args: { check: v.optional(v.boolean()) },
  handler: async (ctx, { check }) => {
    const orders = await ctx.db.query("customerOrders").collect();
    const missing = orders.filter(
      (o) => o.orderType === undefined || o.fulfilment === undefined || o.dueAt === undefined
    );

    if (check) {
      return { total: orders.length, missing: missing.length, patched: 0 };
    }

    for (const o of missing) {
      await ctx.db.patch(o._id, {
        orderType: o.orderType ?? "dine_in",
        fulfilment: o.fulfilment ?? "eat_in",
        // Due when it was placed: a dine-in guest is already at the table.
        dueAt: o.dueAt ?? o.createdAt,
      });
    }

    return { total: orders.length, missing: missing.length, patched: missing.length };
  },
});

/**
 * Backfill `orderPayments` from the settlement columns that predate the table.
 *
 * Before the table existed, "paid" was three columns on the order
 * (`paymentIntentId` / `amountPaid` / `paidAt`) plus a `paymentStatus` flag.
 * Those rows are real money that happened, so they become real payment rows —
 * otherwise `derivePaymentStatus` would fold an empty list and report a paid
 * order as unpaid. A refunded order also gets its signed negative row.
 *
 * Idempotent: every insert is gated on the same `by_reference` read the webhook
 * uses, so a re-run writes nothing. Run with
 *   npx convex run migrations:backfillOrderPayments
 * and re-run with `{ "check": true }` to see what is still unwritten.
 */
export const backfillOrderPayments = internalMutation({
  args: { check: v.optional(v.boolean()) },
  handler: async (ctx, { check }) => {
    const orders = await ctx.db.query("customerOrders").collect();
    let written = 0;
    let pending = 0;

    for (const o of orders) {
      const settled = o.amountPaid ?? 0;
      if (settled <= 0) continue;
      if (o.paymentStatus !== "paid" && o.paymentStatus !== "refunded") continue;

      const tender = o.paymentMethod === "cash" ? "cash" : "stripe";
      const rows: { reference: string; amount: number; at: number }[] = [
        {
          reference: o.paymentIntentId ?? `cash:${o._id}`,
          amount: settled,
          at: o.paidAt ?? o.createdAt,
        },
      ];
      if (o.paymentStatus === "refunded") {
        rows.push({
          reference: `refund:${o._id}`,
          amount: -settled,
          at: o.refundedAt ?? o.paidAt ?? o.createdAt,
        });
      }

      for (const r of rows) {
        const existing = await ctx.db
          .query("orderPayments")
          .withIndex("by_reference", (q) => q.eq("reference", r.reference))
          .collect();
        if (existing.length > 0) continue;
        pending += 1;
        if (check) continue;
        await ctx.db.insert("orderPayments", {
          orderId: o._id,
          tender,
          amount: r.amount,
          reference: r.reference,
          actor: "backfill",
          at: r.at,
        });
        written += 1;
      }
    }

    return { total: orders.length, pending, written };
  },
});

