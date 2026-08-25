/**
 * Season domain — pure TS, no Svelte/Convex imports.
 *
 * A Season is a named, time-bounded variant a screen can show instead of its
 * proceeding (published) composition. It can override content (a different
 * DisplaySectionConfig per slug), skin (palette + greeting + decor), or both.
 *
 * This module is the single source of truth for "which season is active for
 * this slug, right now?" — both the TV and the admin call these same pure
 * functions, so they can never disagree (the same rail as displayName /
 * menuItemReadiness / validateSectionConfig).
 *
 * Resolution is a pure function of (now, catalog, assignments,
 * holidayOccurrences). Holiday occurrences are passed in (computed by the
 * caller from holidays.ts) so this module stays dependency-free.
 */

import type { DisplaySectionConfig } from "./sectionConfig";

// ---------------------------------------------------------------------------
// Season model
// ---------------------------------------------------------------------------

/** Referenced decorative accent sets — one shared decor slot, not per-season CSS. */
export type SeasonDecor = "none" | "valentine" | "christmas" | "easter" | "mid-autumn";

export const ACTIVE_DECOR: readonly SeasonDecor[] = [
	"none",
	"valentine",
	"christmas",
	"easter",
	"mid-autumn",
];

export interface SeasonSkin {
	/** CSS custom-property overrides applied to the layout (palette). */
	palette?: {
		bg?: string;
		surface?: string;
		accent?: string;
		text?: string;
		muted?: string;
		price?: string;
	};
	/** Header greeting (i18n key or literal string). */
	greeting?: string;
	/** Referenced accent set rendered in the shared decor slot. */
	decor?: SeasonDecor;
}

export interface Season {
	/** Stable id, e.g. 'valentine-2026'. */
	id: string;
	/** Display name, e.g. "Valentine's Day". */
	name: string;
	/** Unique, kebab-case. */
	slug: string;
	/** Epoch ms (UTC midnight) — active window start. */
	startsAt: number;
	/** Epoch ms (UTC midnight, inclusive) — active window end. */
	endsAt: number;
	skin: SeasonSkin;
	/**
	 * Per-slug content override. Slugs absent here fall through to their
	 * published config — a season can be partial without blanking others.
	 */
	content?: Record<string, DisplaySectionConfig>;
	/** Inherit a holiday's date range instead of hand-typing startsAt/endsAt. */
	holidayKey?: string;
	archived: boolean;
	/** Epoch ms — used for deterministic tie-break (most-recently-created wins). */
	createdAt: number;
}

// ---------------------------------------------------------------------------
// Holiday occurrence (passed in by the caller)
// ---------------------------------------------------------------------------

export interface HolidayOccurrence {
	/** Epoch ms (UTC midnight) the holiday starts. */
	startsAt: number;
	/** Epoch ms (UTC midnight, inclusive) the holiday ends. */
	endsAt: number;
}

// ---------------------------------------------------------------------------
// Pure queries
// ---------------------------------------------------------------------------

/**
 * Effective active window for a season, resolving holidayKey if present.
 * Returns null if the season references a holiday that has no occurrence
 * (e.g. a year not in the lunisolar table) — the season is not activatable.
 */
export function effectiveWindow(
	season: Season,
	holidayOccurrences: Record<string, HolidayOccurrence>,
): { startsAt: number; endsAt: number } | null {
	if (season.holidayKey) {
		const occ = holidayOccurrences[season.holidayKey];
		if (!occ) return null;
		return { startsAt: occ.startsAt, endsAt: occ.endsAt };
	}
	return { startsAt: season.startsAt, endsAt: season.endsAt };
}

/** Is this season active at `now`? Pure: season + now + holiday occurrences. */
export function isActiveSeason(
	season: Season,
	now: number,
	holidayOccurrences: Record<string, HolidayOccurrence>,
): boolean {
	if (season.archived) return false;
	const window = effectiveWindow(season, holidayOccurrences);
	if (!window) return false;
	return now >= window.startsAt && now <= window.endsAt;
}

export type SeasonStatus = "live" | "upcoming" | "past";

/**
 * Status of a season relative to `now`. Archived seasons report 'past'.
 * A season referencing a holiday with no occurrence also reports 'past'.
 */
export function seasonStatus(
	season: Season,
	now: number,
	holidayOccurrences: Record<string, HolidayOccurrence> = {},
): SeasonStatus {
	if (season.archived) return "past";
	const window = effectiveWindow(season, holidayOccurrences);
	if (!window) return "past";
	if (now < window.startsAt) return "upcoming";
	if (now > window.endsAt) return "past";
	return "live";
}

// ---------------------------------------------------------------------------
// Resolution
// ---------------------------------------------------------------------------

/**
 * Per-slug assignment: a seasonId, 'global' (any global season applies), or
 * null (no season assigned — render the proceeding menu).
 */
export type SeasonAssignment = string | "global" | null;

export type SeasonAssignments = Record<string, SeasonAssignment>;

/**
 * Resolve the active season for a slug at `now`. Pure function of (slug, now,
 * catalog, assignments, holidayOccurrences).
 *
 * - Looks up the slug's assignment; if null → null (proceeding menu).
 * - If 'global', considers every active season in the catalog.
 * - If a specific seasonId, considers just that season.
 * - Tie-break: most-recently-created wins (deterministic).
 *
 * The caller falls through to the published config for any slug the active
 * season doesn't override (D4).
 */
export function getActiveSeason(
	slug: string,
	now: number,
	catalog: Record<string, Season>,
	assignments: SeasonAssignments,
	holidayOccurrences: Record<string, HolidayOccurrence> = {},
): Season | null {
	const assignment = assignments[slug] ?? null;
	if (assignment === null) return null;

	const candidates: Season[] = [];

	if (assignment === "global") {
		for (const season of Object.values(catalog)) {
			if (isActiveSeason(season, now, holidayOccurrences)) {
				candidates.push(season);
			}
		}
	} else {
		const season = catalog[assignment];
		if (season && isActiveSeason(season, now, holidayOccurrences)) {
			candidates.push(season);
		}
	}

	if (candidates.length === 0) return null;
	if (candidates.length === 1) return candidates[0];

	// Tie-break: most-recently-created wins (deterministic, stable).
	return candidates.sort((a, b) => b.createdAt - a.createdAt)[0];
}
