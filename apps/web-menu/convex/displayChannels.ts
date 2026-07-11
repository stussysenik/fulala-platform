import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireRole, MANAGER_PLUS } from "./auth";

// ---------------------------------------------------------------------------
// Display channels — which prepared canvas design is LIVE on each screen.
//
//   siteSettings key "display-channels" -> map screenSlug -> ScreenChannel
//
// A screen (e.g. "tv-noodles") holds a library of design docIds and names at
// most one `liveDocId`. This is the "which design plays" control; it is kept
// SEPARATE from the standby on/off switch (page-settings.isActive), which only
// blanks a screen to the logo. `activateAt` is written for a future scheduler
// but ignored by the live resolver today — manual selection wins.
// ---------------------------------------------------------------------------

const CHANNELS_KEY = "display-channels";

interface ScreenChannel {
  liveDocId: string | null;
  designIds: string[];
  /** Optional future activation time (epoch ms); schedule-ready, not scheduled. */
  activateAt?: number;
}

type ChannelMap = Record<string, ScreenChannel>;

async function readChannels(
  ctx: { db: any },
): Promise<{ row: any | null; map: ChannelMap }> {
  const row = await ctx.db
    .query("siteSettings")
    .withIndex("by_key", (q: any) => q.eq("key", CHANNELS_KEY))
    .first();
  return { row, map: (row?.value as ChannelMap) ?? {} };
}

async function writeChannels(ctx: { db: any }, map: ChannelMap) {
  const { row } = await readChannels(ctx);
  if (row) {
    await ctx.db.patch(row._id, { value: map, updatedAt: Date.now() });
  } else {
    await ctx.db.insert("siteSettings", {
      key: CHANNELS_KEY,
      value: map,
      updatedAt: Date.now(),
    });
  }
}

function ensure(map: ChannelMap, screenSlug: string): ScreenChannel {
  return map[screenSlug] ?? { liveDocId: null, designIds: [] };
}

export const getChannels = query({
  args: {},
  handler: async (ctx): Promise<ChannelMap> => {
    const { map } = await readChannels(ctx);
    return map;
  },
});

// Resolved live PUBLISHED canvas doc per screen — the TV reads this and indexes
// by its own slug (mirrors settings.getPageSettings → index-by-slug, so no
// reactive-arg subscription is needed). Screens with no live design, or a live
// design that has never been published, are simply absent (TV falls back).
export const getLiveDocs = query({
  args: {},
  handler: async (ctx): Promise<Record<string, unknown>> => {
    const { map: channels } = await readChannels(ctx);
    const docsRow = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q: any) => q.eq("key", "canvas-docs"))
      .first();
    const published = (docsRow?.value as Record<string, unknown>) ?? {};
    const out: Record<string, unknown> = {};
    for (const [screenSlug, channel] of Object.entries(channels)) {
      const liveDocId = channel.liveDocId;
      if (liveDocId && published[liveDocId]) out[screenSlug] = published[liveDocId];
    }
    return out;
  },
});

export const getChannel = query({
  args: { screenSlug: v.string() },
  handler: async (ctx, args): Promise<ScreenChannel | null> => {
    const { map } = await readChannels(ctx);
    return map[args.screenSlug] ?? null;
  },
});

// Create a screen channel if it does not exist (idempotent).
export const createScreen = mutation({
  args: { screenSlug: v.string(), token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const { map } = await readChannels(ctx);
    if (map[args.screenSlug]) return;
    await writeChannels(ctx, { ...map, [args.screenSlug]: { liveDocId: null, designIds: [] } });
  },
});

// Register a design under a screen's library (idempotent on docId).
export const addDesignToScreen = mutation({
  args: { screenSlug: v.string(), docId: v.string(), token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const { map } = await readChannels(ctx);
    const channel = ensure(map, args.screenSlug);
    const designIds = channel.designIds.includes(args.docId)
      ? channel.designIds
      : [...channel.designIds, args.docId];
    await writeChannels(ctx, { ...map, [args.screenSlug]: { ...channel, designIds } });
  },
});

// Set (or clear) the single live design for a screen.
export const setLiveDoc = mutation({
  args: { screenSlug: v.string(), docId: v.union(v.string(), v.null()), token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const { map } = await readChannels(ctx);
    const channel = ensure(map, args.screenSlug);
    if (args.docId && !channel.designIds.includes(args.docId)) {
      throw new Error(`Design "${args.docId}" is not in screen "${args.screenSlug}"`);
    }
    await writeChannels(ctx, {
      ...map,
      [args.screenSlug]: { ...channel, liveDocId: args.docId },
    });
  },
});

// Record an optional future activation time (no scheduler acts on it yet).
export const setActivateAt = mutation({
  args: { screenSlug: v.string(), activateAt: v.union(v.number(), v.null()), token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const { map } = await readChannels(ctx);
    const channel = ensure(map, args.screenSlug);
    await writeChannels(ctx, {
      ...map,
      [args.screenSlug]: { ...channel, activateAt: args.activateAt ?? undefined },
    });
  },
});
