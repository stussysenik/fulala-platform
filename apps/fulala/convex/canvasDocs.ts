import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireRole, MANAGER_PLUS } from "./auth";
import { validateDoc, type CanvasDoc } from "../src/lib/canvas/document";

// ---------------------------------------------------------------------------
// Canvas design storage and publish pipeline — the rich-editor sibling of
// displaySections.ts, sharing the same idioms so history lives in one place.
//
//   siteSettings key "canvas-docs"        -> map docId -> CanvasDoc (published)
//   siteSettings key "canvas-docs:draft"  -> map docId -> CanvasDoc (editing)
//
// A `docId` is a design's stable id (CanvasDoc.slug), NOT a screen slug — one
// screen can hold several designs (see display-channels). Every publish appends
// an immutable `displayVersions` row with kind "canvas", so "what did this
// design look like at version N?" always has a true answer, side by side with
// the section-composer's kind "sections" rows.
//
// Validation runs here at the write boundary using the same pure `validateDoc`
// the editor uses — a TV can trust whatever is stored.
// ---------------------------------------------------------------------------

const PUBLISHED_KEY = "canvas-docs";
const DRAFT_KEY = "canvas-docs:draft";
const KIND = "canvas";

type DocMap = Record<string, CanvasDoc>;

async function readMap(
  ctx: { db: any },
  key: string,
): Promise<{ row: any | null; map: DocMap }> {
  const row = await ctx.db
    .query("siteSettings")
    .withIndex("by_key", (q: any) => q.eq("key", key))
    .first();
  return { row, map: (row?.value as DocMap) ?? {} };
}

async function writeMap(ctx: { db: any }, key: string, map: DocMap) {
  const { row } = await readMap(ctx, key);
  if (row) {
    await ctx.db.patch(row._id, { value: map, updatedAt: Date.now() });
  } else {
    await ctx.db.insert("siteSettings", { key, value: map, updatedAt: Date.now() });
  }
}

// Published design for one docId; null = caller renders its built-in default.
export const getPublishedDoc = query({
  args: { docId: v.string() },
  handler: async (ctx, args): Promise<CanvasDoc | null> => {
    const { map } = await readMap(ctx, PUBLISHED_KEY);
    return map[args.docId] ?? null;
  },
});

// Draft for one docId, falling back to published (editing starts from live).
export const getDraftDoc = query({
  args: { docId: v.string() },
  handler: async (ctx, args): Promise<CanvasDoc | null> => {
    const { map: drafts } = await readMap(ctx, DRAFT_KEY);
    if (drafts[args.docId]) return drafts[args.docId] ?? null;
    const { map: published } = await readMap(ctx, PUBLISHED_KEY);
    return published[args.docId] ?? null;
  },
});

// Admin overview: both maps at once so the library can show dirty badges.
export const getAllDocs = query({
  args: {},
  handler: async (ctx) => {
    const { map: published } = await readMap(ctx, PUBLISHED_KEY);
    const { map: drafts } = await readMap(ctx, DRAFT_KEY);
    return { published, drafts };
  },
});

// Save a draft. Rejects malformed docs — truth at the boundary.
export const saveDraft = mutation({
  args: { docId: v.string(), doc: v.any(), token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const errors = validateDoc(args.doc);
    if (errors.length > 0) {
      throw new Error(`Invalid canvas doc: ${errors.join("; ")}`);
    }
    const { map } = await readMap(ctx, DRAFT_KEY);
    await writeMap(ctx, DRAFT_KEY, { ...map, [args.docId]: args.doc as CanvasDoc });
  },
});

// Publish a design's draft: copy draft -> published, append a version row.
export const publish = mutation({
  args: { docId: v.string(), note: v.optional(v.string()), token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const { map: drafts } = await readMap(ctx, DRAFT_KEY);
    const doc = drafts[args.docId];
    if (!doc) throw new Error(`No draft to publish for "${args.docId}"`);

    const errors = validateDoc(doc);
    if (errors.length > 0) {
      throw new Error(`Draft is invalid: ${errors.join("; ")}`);
    }

    const { map: published } = await readMap(ctx, PUBLISHED_KEY);
    await writeMap(ctx, PUBLISHED_KEY, { ...published, [args.docId]: doc });

    const versions = await ctx.db
      .query("displayVersions")
      .withIndex("by_slug", (q) => q.eq("slug", args.docId))
      .collect();
    const nextVersion =
      versions
        .filter((row) => row.kind === KIND)
        .reduce((max, row) => Math.max(max, row.version), 0) + 1;

    await ctx.db.insert("displayVersions", {
      slug: args.docId,
      settings: doc,
      version: nextVersion,
      publishedAt: Date.now(),
      note: args.note,
      kind: KIND,
    });

    return { version: nextVersion };
  },
});

// Version history for a design, newest first.
export const getVersions = query({
  args: { docId: v.string() },
  handler: async (ctx, args) => {
    const versions = await ctx.db
      .query("displayVersions")
      .withIndex("by_slug", (q) => q.eq("slug", args.docId))
      .collect();
    return versions
      .filter((row) => row.kind === KIND)
      .sort((a, b) => b.version - a.version);
  },
});

// Every canvas version across all designs (for the states archive tab).
export const getAllVersions = query({
  args: {},
  handler: async (ctx) => {
    const versions = await ctx.db.query("displayVersions").collect();
    return versions
      .filter((row) => row.kind === KIND)
      .sort((a, b) => b.publishedAt - a.publishedAt);
  },
});

// Restore: re-publish an old design as a NEW version (append-only, history is
// never rewritten). Also syncs the draft so the editor shows what is now live.
export const restoreVersion = mutation({
  args: { versionId: v.id("displayVersions"), token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const row = await ctx.db.get(args.versionId);
    if (!row || row.kind !== KIND) {
      throw new Error("Version not found");
    }
    const doc = row.settings as CanvasDoc;
    const errors = validateDoc(doc);
    if (errors.length > 0) {
      throw new Error(
        `Stored version no longer valid on this deployment: ${errors.join("; ")}`,
      );
    }

    const { map: drafts } = await readMap(ctx, DRAFT_KEY);
    await writeMap(ctx, DRAFT_KEY, { ...drafts, [row.slug]: doc });

    const { map: published } = await readMap(ctx, PUBLISHED_KEY);
    await writeMap(ctx, PUBLISHED_KEY, { ...published, [row.slug]: doc });

    const versions = await ctx.db
      .query("displayVersions")
      .withIndex("by_slug", (q) => q.eq("slug", row.slug))
      .collect();
    const nextVersion =
      versions
        .filter((r) => r.kind === KIND)
        .reduce((max, r) => Math.max(max, r.version), 0) + 1;

    await ctx.db.insert("displayVersions", {
      slug: row.slug,
      settings: doc,
      version: nextVersion,
      publishedAt: Date.now(),
      note: `Restored from version ${row.version}`,
      kind: KIND,
    });

    return { version: nextVersion };
  },
});
