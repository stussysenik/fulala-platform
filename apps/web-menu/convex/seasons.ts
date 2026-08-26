import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireRole, MANAGER_PLUS } from "./auth";
import {
	validateSectionConfig,
	getActiveSeason as getActiveSeasonPure,
	seasonStatus,
	type DisplaySectionConfig,
	type Season,
	type SeasonStatus,
} from "@fulala/domain";
import { getHolidayOccurrence } from "../src/lib/domain/holidays";

// ---------------------------------------------------------------------------
// Season storage — additive siteSettings keys (no schema migration).
//   key "season-catalog"      -> Record<seasonId, Season>
//   key "season-assignments"  -> Record<slug, seasonId | "global" | null>
// Same idiom as section-config / holiday-prefs / page-settings.
// ---------------------------------------------------------------------------

const CATALOG_KEY = "season-catalog";
const ASSIGNMENTS_KEY = "season-assignments";

async function readCatalog(ctx: { db: any }): Promise<Record<string, Season>> {
	const row = await ctx.db
		.query("siteSettings")
		.withIndex("by_key", (q: any) => q.eq("key", CATALOG_KEY))
		.first();
	return (row?.value as Record<string, Season>) ?? {};
}

async function writeCatalog(ctx: { db: any }, catalog: Record<string, Season>) {
	const row = await ctx.db
		.query("siteSettings")
		.withIndex("by_key", (q: any) => q.eq("key", CATALOG_KEY))
		.first();
	if (row) {
		await ctx.db.patch(row._id, { value: catalog, updatedAt: Date.now() });
	} else {
		await ctx.db.insert("siteSettings", {
			key: CATALOG_KEY,
			value: catalog,
			updatedAt: Date.now(),
		});
	}
}

async function readAssignments(
	ctx: { db: any },
): Promise<Record<string, string | "global" | null>> {
	const row = await ctx.db
		.query("siteSettings")
		.withIndex("by_key", (q: any) => q.eq("key", ASSIGNMENTS_KEY))
		.first();
	return (row?.value as Record<string, string | "global" | null>) ?? {};
}

async function writeAssignments(
	ctx: { db: any },
	assignments: Record<string, string | "global" | null>,
) {
	const row = await ctx.db
		.query("siteSettings")
		.withIndex("by_key", (q: any) => q.eq("key", ASSIGNMENTS_KEY))
		.first();
	if (row) {
		await ctx.db.patch(row._id, { value: assignments, updatedAt: Date.now() });
	} else {
		await ctx.db.insert("siteSettings", {
			key: ASSIGNMENTS_KEY,
			value: assignments,
			updatedAt: Date.now(),
		});
	}
}

// Build the holiday-occurrences map for the pure resolver: every holidayKey
// referenced by any season in the catalog, resolved against `now`.
function holidayOccurrencesFor(
	catalog: Record<string, Season>,
	now: number,
): Record<string, { startsAt: number; endsAt: number }> {
	const date = new Date(now);
	const occurrences: Record<string, { startsAt: number; endsAt: number }> = {};
	const seen = new Set<string>();
	for (const season of Object.values(catalog)) {
		const key = season.holidayKey;
		if (!key || seen.has(key)) continue;
		seen.add(key);
		const occ = getHolidayOccurrence(key, date);
		if (occ) occurrences[key] = occ;
	}
	return occurrences;
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

/** All seasons (admin list). */
export const getSeasons = query({
	args: {},
	handler: async (ctx) => {
		return await readCatalog(ctx);
	},
});

/** One season by id. */
export const getSeason = query({
	args: { id: v.string() },
	handler: async (ctx, args) => {
		const catalog = await readCatalog(ctx);
		return catalog[args.id] ?? null;
	},
});

/**
 * Server mirror of the pure resolver. Reads the catalog + assignments,
 * resolves holiday occurrences, and returns the active season for `slug` at
 * `now` (defaults to Date.now(), injectable for tests/admin preview).
 * Validates stored content defensively — rejects a config that no longer
 * validates on this deploy.
 */
export const getActiveSeason = query({
	args: { slug: v.string(), now: v.optional(v.number()) },
	handler: async (ctx, args) => {
		const now = args.now ?? Date.now();
		const catalog = await readCatalog(ctx);
		const assignments = await readAssignments(ctx);

		// Defensive validation: a stored season's content must still validate
		// on this deployment (truth at the boundary, same rail as drafts).
		for (const season of Object.values(catalog)) {
			if (!season.content) continue;
			for (const [slug, config] of Object.entries(season.content)) {
				const errors = validateSectionConfig(config);
				if (errors.length > 0) {
					throw new Error(
						`Season "${season.id}" has invalid content for "${slug}": ${errors.join("; ")}`,
					);
				}
			}
		}

		const occurrences = holidayOccurrencesFor(catalog, now);
		return getActiveSeasonPure(args.slug, now, catalog, assignments, occurrences);
	},
});


/**
 * Status of every season in the catalog at `now` (injectable) — single query
 * for the admin list badges (live/upcoming/past). Seasons not found / with an
 * unresolvable holiday report 'past'. Never throws.
 */
export const getSeasonStatuses = query({
	args: { now: v.optional(v.number()) },
	handler: async (ctx, args) => {
		const now = args.now ?? Date.now();
		const catalog = await readCatalog(ctx);
		const occurrences = holidayOccurrencesFor(catalog, now);
		const out: Record<string, SeasonStatus> = {};
		for (const [id, season] of Object.entries(catalog)) {
			out[id] = seasonStatus(season, now, occurrences) as SeasonStatus;
		}
		return out;
	},
});

/**
 * Current per-slug assignments (admin UI binds checkboxes to this). Mirrors
 * readAssignments — `Record<slug, seasonId | 'global' | null>`.
 */
export const getAssignments = query({
	args: {},
	handler: async (ctx) => {
		return await readAssignments(ctx);
	},
});

/** Season status (live/upcoming/past) for admin badges. */
export const getSeasonStatus = query({
	args: { id: v.string(), now: v.optional(v.number()) },
	handler: async (ctx, args) => {
		const now = args.now ?? Date.now();
		const catalog = await readCatalog(ctx);
		const season = catalog[args.id];
		if (!season) return null;
		const occurrences = holidayOccurrencesFor(catalog, now);
		return seasonStatus(season, now, occurrences) as SeasonStatus;
	},
});

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

/**
 * Create or update a season. MANAGER_PLUS. Validates content at write time
 * (truth at the boundary). Requires startsAt <= endsAt unless holidayKey is set.
 */
export const upsertSeason = mutation({
	args: {
		season: v.any(),
		token: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		await requireRole(ctx, args.token, MANAGER_PLUS);
		const s = args.season as Season;

		if (typeof s.id !== "string" || s.id.length === 0) {
			throw new Error('Season "id" must be a non-empty string');
		}
		if (typeof s.name !== "string" || s.name.length === 0) {
			throw new Error('Season "name" must be a non-empty string');
		}
		if (typeof s.slug !== "string" || s.slug.length === 0) {
			throw new Error('Season "slug" must be a non-empty string');
		}

		// Date window: either explicit startsAt/endsAt (start <= end) or a holidayKey.
		if (!s.holidayKey) {
			if (typeof s.startsAt !== "number" || typeof s.endsAt !== "number") {
				throw new Error("Season requires startsAt/endsAt or a holidayKey");
			}
			if (s.startsAt > s.endsAt) {
				throw new Error("startsAt must be <= endsAt");
			}
		} else {
			const occ = getHolidayOccurrence(s.holidayKey, new Date());
			if (!occ) {
				throw new Error(`Unknown or unresolvable holidayKey "${s.holidayKey}"`);
			}
		}

		// Validate any content overrides.
		if (s.content) {
			for (const [slug, config] of Object.entries(s.content)) {
				const errors = validateSectionConfig(config);
				if (errors.length > 0) {
					throw new Error(`Content for "${slug}" is invalid: ${errors.join("; ")}`);
				}
			}
		}

		const catalog = await readCatalog(ctx);
		const isUpdate = !!catalog[s.id];
		const createdAt = isUpdate ? catalog[s.id]!.createdAt : Date.now();
		await writeCatalog(ctx, {
			...catalog,
			[s.id]: { ...s, createdAt },
		});
		return { id: s.id, createdAt };
	},
});

/** Archive (retire) a season — never hard-delete; history is kept. */
export const archiveSeason = mutation({
	args: { id: v.string(), token: v.optional(v.string()) },
	handler: async (ctx, args) => {
		await requireRole(ctx, args.token, MANAGER_PLUS);
		const catalog = await readCatalog(ctx);
		const season = catalog[args.id];
		if (!season) throw new Error(`Season "${args.id}" not found`);
		await writeCatalog(ctx, {
			...catalog,
			[args.id]: { ...season, archived: true },
		});
	},
});

/** Assign a season to a slug (or 'global' or null to clear). */
export const assignSeason = mutation({
	args: {
		slug: v.string(),
		seasonId: v.union(v.string(), v.literal("global"), v.null()),
		token: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		await requireRole(ctx, args.token, MANAGER_PLUS);
		const assignments = await readAssignments(ctx);
		await writeAssignments(ctx, {
			...assignments,
			[args.slug]: args.seasonId,
		});
	},
});

// ---------------------------------------------------------------------------
// Dev-only seed
// ---------------------------------------------------------------------------

/**
 * Seed a Valentine season record (dev-only, guarded by NODE_ENV). Idempotent.
 * The palette + greeting + decor mirror the current (tv-valentine) CSS so the
 * seasonal variant renders identically through the dynamic route.
 */
export const seedValentineSeason = mutation({
	args: { token: v.optional(v.string()) },
	handler: async (ctx, args) => {
		if (process.env.NODE_ENV === "production") {
			throw new Error("seedValentineSeason is dev-only");
		}
		await requireRole(ctx, args.token, MANAGER_PLUS);

		const catalog = await readCatalog(ctx);
		const existing = catalog["valentine-2026"];
		if (existing && !existing.archived) {
			return { id: "valentine-2026", seeded: false, reason: "already exists" };
		}

		const season: Season = {
			id: "valentine-2026",
			name: "Valentine's Day",
			slug: "valentine",
			holidayKey: "valentyn",
			startsAt: 0, // unused when holidayKey is set
			endsAt: 0,
			skin: {
				palette: {
					bg: "#FFF5F7",
					surface: "#FFFFFF",
					accent: "#E8527E",
					text: "#3A1A24",
					muted: "#8B6B73",
					price: "#B8355A",
				},
				greeting: "Happy Valentine's Day",
				decor: "valentine",
			},
			archived: false,
			createdAt: Date.now(),
		};

		await writeCatalog(ctx, { ...catalog, [season.id]: season });
		return { id: season.id, seeded: true };
	},
});
