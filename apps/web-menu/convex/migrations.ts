import { v } from "convex/values";
import { internalMutation, query } from "./_generated/server";

/**
 * Map of itemCode → illustrative stock image URL. Applied to existing items
 * that have no image. Re-running is safe — already-imaged items are skipped.
 * Run with: npx convex run migrations:backfillItemImages
 */
const IMAGE_MAP: Record<string, string> = {
  // Steamed dumplings
  D1: "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?w=400&h=400&fit=crop",
  D2: "https://images.unsplash.com/photo-1563245372-f21724e3856d?w=400&h=400&fit=crop",
  D3: "https://images.unsplash.com/photo-1529692236671-f1f6cf9683ba?w=400&h=400&fit=crop",
  D4: "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=400&h=400&fit=crop",
  D5: "https://images.unsplash.com/photo-1596797038530-2c107229654b?w=400&h=400&fit=crop",
  D6: "https://images.unsplash.com/photo-1547928576-b822bc410bdf?w=400&h=400&fit=crop",
  D7: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=400&h=400&fit=crop",
  D8: "https://images.unsplash.com/photo-1563245372-f21724e3856d?w=400&h=400&fit=crop",
  D9: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop",
  D10: "https://images.unsplash.com/photo-1552611052-33e04de5b5b7?w=400&h=400&fit=crop",
  // Noodle soups
  Nu1: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=400&fit=crop",
  Nu2: "https://images.unsplash.com/photo-1555126634-323283e090fa?w=400&h=400&fit=crop",
  Nu3: "https://images.unsplash.com/photo-1552611052-33e04de5b5b7?w=400&h=400&fit=crop",
  Nu4: "https://images.unsplash.com/photo-1598514982205-f36b96d1e8d4?w=400&h=400&fit=crop",
  Nu5: "https://images.unsplash.com/photo-1609501676725-7186f017a4b7?w=400&h=400&fit=crop",
  Nu6: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=400&fit=crop",
  Nu7: "https://images.unsplash.com/photo-1557872943-16a5ac26437e?w=400&h=400&fit=crop",
  Nu8: "https://images.unsplash.com/photo-1552611052-33e04de5b5b7?w=400&h=400&fit=crop",
  Nu10: "https://images.unsplash.com/photo-1598514982205-f36b96d1e8d4?w=400&h=400&fit=crop",
  Nu11: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=400&fit=crop",
  Nu13: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=400&fit=crop",
  R9: "https://images.unsplash.com/photo-1541658016709-82535e94bc69?w=400&h=400&fit=crop",
  R12: "https://images.unsplash.com/photo-1541658016709-82535e94bc69?w=400&h=400&fit=crop",
  // Cold dishes
  P1: "https://images.unsplash.com/photo-1606851094369-7525b5578913?w=400&h=400&fit=crop",
  P2: "https://images.unsplash.com/photo-1564834724105-918b73d1b9e0?w=400&h=400&fit=crop",
  P3: "https://images.unsplash.com/photo-1583224964978-2257b960c3d3?w=400&h=400&fit=crop",
  // Snacks
  S1: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=400&h=400&fit=crop",
  S2: "https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?w=400&h=400&fit=crop",
  S3: "https://images.unsplash.com/photo-1564834724105-918b73d1b9e0?w=400&h=400&fit=crop",
  // Desserts
  TD1: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop",
  TD2: "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?w=400&h=400&fit=crop",
  TD3: "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=400&h=400&fit=crop",
  TD4: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop",
  // Drinks
  H1: "https://images.unsplash.com/photo-1621263764928-df1444c5e859?w=400&h=400&fit=crop",
  H2: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=400&h=400&fit=crop",
  H3: "https://images.unsplash.com/photo-1534353473418-4cfa6c56fd38?w=400&h=400&fit=crop",
  H4: "https://images.unsplash.com/photo-1571068316344-75bc76f77890?w=400&h=400&fit=crop",
  H5: "https://images.unsplash.com/photo-1547534620-35a292957f69?w=400&h=400&fit=crop",
  H6: "https://images.unsplash.com/photo-1534353473418-4cfa6c56fd38?w=400&h=400&fit=crop",
  H7: "https://images.unsplash.com/photo-1497534446932-c925b458314e?w=400&h=400&fit=crop",
  H8: "/images/drinks/tsingtao.webp",
  H9: "https://images.unsplash.com/photo-1608270586620-248524c67de9?w=400&h=400&fit=crop",
  A1: "https://images.unsplash.com/photo-1554866585-cd94860890b7?w=400&h=400&fit=crop",
  A2: "https://images.unsplash.com/photo-1554866585-cd94860890b7?w=400&h=400&fit=crop",
  A3: "/images/drinks/wanglaoji.webp",
  A4: "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&h=400&fit=crop",
  A5: "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&h=400&fit=crop",
  A6: "https://images.unsplash.com/photo-1523362628745-0c100150b504?w=400&h=400&fit=crop",
  A7: "https://images.unsplash.com/photo-1523362628745-0c100150b504?w=400&h=400&fit=crop",
  CT1: "https://images.unsplash.com/photo-1594631252845-29fc4cc8cde9?w=400&h=400&fit=crop",
  CT2: "https://images.unsplash.com/photo-1556881286-fc6915169721?w=400&h=400&fit=crop",
  CT3: "https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=400&h=400&fit=crop",
  // Extras
  E1: "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?w=400&h=400&fit=crop",
  E2: "https://images.unsplash.com/photo-1482049016688-2d3e1b311543?w=400&h=400&fit=crop",
  E3: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=400&fit=crop",
  E4: "https://images.unsplash.com/photo-1544025162-d76694265947?w=400&h=400&fit=crop",
  E5: "https://images.unsplash.com/photo-1588347818405-5ac455b3a86a?w=400&h=400&fit=crop",
  E6: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400&h=400&fit=crop",
};

export const backfillItemImages = internalMutation({
  args: { check: v.optional(v.boolean()) },
  handler: async (ctx, { check }) => {
    const items = await ctx.db.query("menuItems").collect();
    let patched = 0;
    let skipped = 0;

    for (const item of items) {
      const url = IMAGE_MAP[item.itemCode ?? ""];
      if (!url) {
        skipped++;
        continue;
      }
      if (item.imageUrl) {
        skipped++;
        continue;
      }
      if (check) {
        patched++;
        continue;
      }
      await ctx.db.patch(item._id, {
        imageUrl: url,
        isIllustrative: true,
      });
      patched++;
    }

    return { total: items.length, patched, skipped };
  },
});

export const getItemImageStatus = query({
  args: {},
  handler: async (ctx) => {
    const items = await ctx.db.query("menuItems").collect();
    const withImage = items.filter((i) => i.imageUrl).length;
    return { total: items.length, withImage, without: items.length - withImage };
  },
});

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

