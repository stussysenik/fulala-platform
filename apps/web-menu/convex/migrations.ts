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
