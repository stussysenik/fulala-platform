/**
 * Seed — a deterministic local demo dataset so the full loop (provision QR →
 * scan → order → pay stub → KDS → status) is runnable on a fresh deployment.
 * Idempotent: it no-ops if a menu already exists, so `pnpm seed` is safe to
 * re-run. Keyed by slug/itemCode, never by minted `_id`. Local only — this is
 * NOT production data.
 */
import { internalMutation } from "./_generated/server";
import { DEFAULT_VAT } from "@fulala/domain";

export const run = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("categories").first();
    if (existing) return { seeded: false, reason: "already seeded" };

    // ---- VAT singleton (the only place the rate lives) ----------------------
    await ctx.db.insert("vatConfig", {
      key: "singleton",
      rateBps: DEFAULT_VAT.rateBps,
      mode: DEFAULT_VAT.mode,
    });

    // ---- Owner (dev only) ---------------------------------------------------
    // Credentials are NOT seeded here: with Convex Auth the password lives in
    // authAccounts and is created via the Password provider's sign-up flow.
    // This row just establishes the owner identity + role for the demo.
    await ctx.db.insert("users", {
      email: "owner@fulala.local",
      name: "Demo Owner",
      role: "owner",
      isActive: true,
    });

    // ---- Menu ---------------------------------------------------------------
    const dumplings = await ctx.db.insert("categories", {
      slug: "dumplings",
      name: { cs: "Knedlíčky", en: "Dumplings", zh: "饺子" },
      sortOrder: 0,
      isActive: true,
    });
    const drinks = await ctx.db.insert("categories", {
      slug: "drinks",
      name: { cs: "Nápoje", en: "Drinks", zh: "饮料" },
      sortOrder: 1,
      isActive: true,
    });

    await ctx.db.insert("menuItems", {
      categoryId: dumplings,
      name: { cs: "Vepřové knedlíčky", en: "Pork Dumplings", zh: "猪肉饺子" },
      description: "Steamed, served with dipping sauce.",
      price: 12000, // 120.00 CZK
      priceTiers: [
        { label: "4 ks", price: 12000 },
        { label: "6 ks", price: 16500 },
        { label: "12 ks", price: 29000 },
      ],
      optionGroups: [
        {
          key: "sauce",
          label: "Sauce",
          required: false,
          multiple: false,
          values: [
            { value: "soy", label: "Soy", isDefault: true },
            { value: "chili", label: "Chili", priceDelta: 1500 },
          ],
        },
      ],
      allergens: [1, 6],
      isAvailable: true,
      sortOrder: 0,
      itemCode: "DUMP-PORK",
    });

    await ctx.db.insert("menuItems", {
      categoryId: drinks,
      name: { cs: "Limonáda", en: "Lemonade", zh: "柠檬水" },
      price: 6500, // 65.00 CZK
      isAvailable: true,
      sortOrder: 0,
      itemCode: "DRINK-LEM",
    });

    // ---- Floor: tables + bound QR codes -------------------------------------
    let qrCount = 0;
    for (const label of ["1", "2", "3"]) {
      const tableId = await ctx.db.insert("tables", {
        label,
        capacity: 4,
        status: "available",
        isActive: true,
      });
      const code = `t_demo${label}`;
      const qrId = await ctx.db.insert("qrCodes", {
        code,
        tableId,
        isActive: true,
        scansCount: 0,
        createdAt: Date.now(),
      });
      await ctx.db.patch(tableId, { qrCodeId: qrId });
      qrCount++;
    }

    return { seeded: true, categories: 2, menuItems: 2, tables: qrCount };
  },
});
