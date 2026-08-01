import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireRole, MANAGER_PLUS } from "./auth";

// ---------------------------------------------------------------------------
// Screen registry — authoritative list of what screens exist, their labels,
// and metadata. Separate from displayChannels (which canvas design is live)
// and page-settings (per-display overrides).
//
//   siteSettings key "screen-registry" -> Record<slug, ScreenMeta>
// ---------------------------------------------------------------------------

const REGISTRY_KEY = "screen-registry";
const CHANNELS_KEY = "display-channels";
const PAGE_SETTINGS_KEY = "page-settings";

interface ScreenMeta {
  title: string;
  subtitle: string;
  defaultCategory: string;
  isTvScreen: boolean;
  archived: boolean;
  createdAt: number;
}

type ScreenRegistry = Record<string, ScreenMeta>;

async function readRegistry(
  ctx: { db: any },
): Promise<{ row: any | null; map: ScreenRegistry }> {
  const row = await ctx.db
    .query("siteSettings")
    .withIndex("by_key", (q: any) => q.eq("key", REGISTRY_KEY))
    .first();
  return { row, map: (row?.value as ScreenRegistry) ?? {} };
}

async function writeRegistry(ctx: { db: any }, map: ScreenRegistry): Promise<void> {
  const { row } = await readRegistry(ctx);
  if (row) {
    await ctx.db.patch(row._id, { value: map, updatedAt: Date.now() });
  } else {
    await ctx.db.insert("siteSettings", {
      key: REGISTRY_KEY,
      value: map,
      updatedAt: Date.now(),
    });
  }
}

// Active (non-archived) entries first, sorted by createdAt; archived entries last.
export const getScreens = query({
  args: {},
  handler: async (ctx): Promise<Array<ScreenMeta & { slug: string }>> => {
    const { map } = await readRegistry(ctx);
    return Object.entries(map)
      .map(([slug, meta]) => ({ slug, ...meta }))
      .sort((a, b) => {
        if (a.archived !== b.archived) return a.archived ? 1 : -1;
        return a.createdAt - b.createdAt;
      });
  },
});

export const getScreen = query({
  args: { slug: v.string() },
  handler: async (ctx, args): Promise<(ScreenMeta & { slug: string }) | null> => {
    const { map } = await readRegistry(ctx);
    const meta = map[args.slug];
    return meta ? { slug: args.slug, ...meta } : null;
  },
});

// Upsert a screen and ensure a display-channels entry exists (idempotent).
export const registerScreen = mutation({
  args: {
    slug: v.string(),
    title: v.string(),
    subtitle: v.optional(v.string()),
    defaultCategory: v.string(),
    isTvScreen: v.optional(v.boolean()),
    token: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const { map } = await readRegistry(ctx);
    const existing = map[args.slug];
    await writeRegistry(ctx, {
      ...map,
      [args.slug]: {
        title: args.title,
        subtitle: args.subtitle ?? "",
        defaultCategory: args.defaultCategory,
        isTvScreen: args.isTvScreen ?? true,
        archived: existing?.archived ?? false,
        createdAt: existing?.createdAt ?? Date.now(),
      },
    });

    // Ensure display-channels entry (same as displayChannels.createScreen, inlined)
    const channelsRow = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q: any) => q.eq("key", CHANNELS_KEY))
      .first();
    const channels = (channelsRow?.value as Record<string, unknown>) ?? {};
    if (!channels[args.slug]) {
      const updated = { ...channels, [args.slug]: { liveDocId: null, designIds: [] } };
      if (channelsRow) {
        await ctx.db.patch(channelsRow._id, { value: updated, updatedAt: Date.now() });
      } else {
        await ctx.db.insert("siteSettings", {
          key: CHANNELS_KEY,
          value: updated,
          updatedAt: Date.now(),
        });
      }
    }
  },
});

// Patch title / subtitle only — slug is immutable post-create.
export const updateScreenMeta = mutation({
  args: {
    slug: v.string(),
    title: v.optional(v.string()),
    subtitle: v.optional(v.string()),
    token: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const { map } = await readRegistry(ctx);
    const existing = map[args.slug];
    if (!existing) throw new Error(`Screen "${args.slug}" not found`);
    await writeRegistry(ctx, {
      ...map,
      [args.slug]: {
        ...existing,
        ...(args.title !== undefined && { title: args.title }),
        ...(args.subtitle !== undefined && { subtitle: args.subtitle }),
      },
    });
  },
});

// Archive a screen: excludes from main list + sets display to standby.
export const archiveScreen = mutation({
  args: { slug: v.string(), token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const { map } = await readRegistry(ctx);
    const existing = map[args.slug];
    if (!existing) throw new Error(`Screen "${args.slug}" not found`);
    await writeRegistry(ctx, { ...map, [args.slug]: { ...existing, archived: true } });

    // isActive: false in page-settings (same as the admin "Display off" toggle)
    const psRow = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q: any) => q.eq("key", PAGE_SETTINGS_KEY))
      .first();
    const current = (psRow?.value as Record<string, unknown>) ?? {};
    const merged = {
      ...current,
      [args.slug]: {
        ...((current[args.slug] as Record<string, unknown>) ?? {}),
        isActive: false,
      },
    };
    if (psRow) {
      await ctx.db.patch(psRow._id, { value: merged, updatedAt: Date.now() });
    } else {
      await ctx.db.insert("siteSettings", {
        key: PAGE_SETTINGS_KEY,
        value: merged,
        updatedAt: Date.now(),
      });
    }
  },
});

// Dev seed: writes the three TV screens + home. Idempotent — safe to re-run.
// Usage: npx convex run screenRegistry:seedScreenRegistry
export const seedScreenRegistry = mutation({
  args: {},
  handler: async (ctx) => {
    const { map } = await readRegistry(ctx);
    const now = Date.now();
    const seeds: Array<[string, Omit<ScreenMeta, "archived" | "createdAt">]> = [
      ["tv-noodles", { title: "TV — Noodles", subtitle: "Polévky s nudlemi / Noodle soups screen", defaultCategory: "noodle-soups", isTvScreen: true }],
      ["tv-dumplings", { title: "TV — Dumplings", subtitle: "Parní knedlíčky / Steamed dumplings screen", defaultCategory: "steamed-dumplings", isTvScreen: true }],
      ["tv-info", { title: "TV — Info & Drinks", subtitle: "Discounts, extras and drinks screen", defaultCategory: "extras", isTvScreen: true }],
      ["home", { title: "Digital Menu (home)", subtitle: "Mobile / web menu at the root URL", defaultCategory: "", isTvScreen: false }],
    ];
    const updated = { ...map };
    for (const [slug, meta] of seeds) {
      if (!updated[slug]) {
        updated[slug] = { ...meta, archived: false, createdAt: now };
      }
    }
    await writeRegistry(ctx, updated);
  },
});
