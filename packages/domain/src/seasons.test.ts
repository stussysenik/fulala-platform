import { describe, it, expect } from "vitest";
import {
	isActiveSeason,
	getActiveSeason,
	seasonStatus,
	effectiveWindow,
	type Season,
	type HolidayOccurrence,
} from "./seasons";
import type { DisplaySectionConfig } from "./sectionConfig";

const DAY = 24 * 60 * 60 * 1000;

// A baseline season: Feb 10–16, 2026 (UTC midnight).
const FEB_10 = Date.UTC(2026, 1, 10);
const FEB_16 = Date.UTC(2026, 1, 16);
const FEB_13 = Date.UTC(2026, 1, 13);
const FEB_14 = Date.UTC(2026, 1, 14);

function makeSeason(overrides: Partial<Season> = {}): Season {
	return {
		id: "valentine-2026",
		name: "Valentine's Day",
		slug: "valentine",
		startsAt: FEB_10,
		endsAt: FEB_16,
		skin: { palette: { accent: "#E8527E" }, greeting: "Happy Valentine's", decor: "valentine" },
		archived: false,
		createdAt: 1_700_000_000_000,
		...overrides,
	};
}

const emptyOccurrences: Record<string, HolidayOccurrence> = {};

describe("effectiveWindow", () => {
	it("returns startsAt/endsAt when no holidayKey", () => {
		const s = makeSeason();
		expect(effectiveWindow(s, emptyOccurrences)).toEqual({ startsAt: FEB_10, endsAt: FEB_16 });
	});

	it("resolves holidayKey to the holiday's occurrence", () => {
		const s = makeSeason({ holidayKey: "valentyn" });
		const occ = { valentyn: { startsAt: FEB_14, endsAt: FEB_14 } };
		expect(effectiveWindow(s, occ)).toEqual({ startsAt: FEB_14, endsAt: FEB_14 });
	});

	it("returns null when holidayKey has no occurrence", () => {
		const s = makeSeason({ holidayKey: "cny" });
		expect(effectiveWindow(s, emptyOccurrences)).toBeNull();
	});
});

describe("isActiveSeason", () => {
	it("is true within the inclusive window", () => {
		const s = makeSeason();
		expect(isActiveSeason(s, FEB_10, emptyOccurrences)).toBe(true); // start inclusive
		expect(isActiveSeason(s, FEB_14, emptyOccurrences)).toBe(true); // mid
		expect(isActiveSeason(s, FEB_16, emptyOccurrences)).toBe(true); // end inclusive
	});

	it("is false before and after the window", () => {
		const s = makeSeason();
		expect(isActiveSeason(s, FEB_10 - DAY, emptyOccurrences)).toBe(false);
		expect(isActiveSeason(s, FEB_16 + DAY, emptyOccurrences)).toBe(false);
	});

	it("excludes archived seasons", () => {
		const s = makeSeason({ archived: true });
		expect(isActiveSeason(s, FEB_14, emptyOccurrences)).toBe(false);
	});

	it("resolves holidayKey inheritance (occurrence covering now)", () => {
		const s = makeSeason({ holidayKey: "valentyn" });
		const occ = { valentyn: { startsAt: FEB_14, endsAt: FEB_14 } };
		expect(isActiveSeason(s, FEB_14, occ)).toBe(true);
		expect(isActiveSeason(s, FEB_13, occ)).toBe(false);
	});

	it("is false when holidayKey has no occurrence", () => {
		const s = makeSeason({ holidayKey: "cny" });
		expect(isActiveSeason(s, FEB_14, emptyOccurrences)).toBe(false);
	});
});

describe("seasonStatus", () => {
	it("reports live / upcoming / past relative to now", () => {
		const s = makeSeason();
		expect(seasonStatus(s, FEB_14, emptyOccurrences)).toBe("live");
		expect(seasonStatus(s, FEB_10 - DAY, emptyOccurrences)).toBe("upcoming");
		expect(seasonStatus(s, FEB_16 + DAY, emptyOccurrences)).toBe("past");
	});

	it("reports past for archived seasons", () => {
		const s = makeSeason({ archived: true });
		expect(seasonStatus(s, FEB_14, emptyOccurrences)).toBe("past");
	});

	it("reports past when holidayKey has no occurrence", () => {
		const s = makeSeason({ holidayKey: "cny" });
		expect(seasonStatus(s, FEB_14, emptyOccurrences)).toBe("past");
	});
});

describe("getActiveSeason", () => {
	const catalog: Record<string, Season> = {
		"valentine-2026": makeSeason(),
		"christmas-2026": makeSeason({
			id: "christmas-2026",
			name: "Christmas",
			slug: "christmas",
			startsAt: Date.UTC(2026, 11, 24),
			endsAt: Date.UTC(2026, 11, 26),
			skin: { decor: "christmas" },
			createdAt: 1_700_000_000_001,
		}),
	};

	it("returns null when the slug has no assignment", () => {
		expect(getActiveSeason("tv-dumplings", FEB_14, catalog, {})).toBeNull();
	});

	it("returns null when assignment is null", () => {
		expect(getActiveSeason("tv-dumplings", FEB_14, catalog, { "tv-dumplings": null })).toBeNull();
	});

	it("resolves a specific seasonId assignment", () => {
		const result = getActiveSeason(
			"tv-dumplings",
			FEB_14,
			catalog,
			{ "tv-dumplings": "valentine-2026" },
		);
		expect(result?.id).toBe("valentine-2026");
	});

	it("returns null when the assigned season is not active (wrong date)", () => {
		const result = getActiveSeason(
			"tv-dumplings",
			Date.UTC(2026, 6, 1), // July — nothing active
			catalog,
			{ "tv-dumplings": "valentine-2026" },
		);
		expect(result).toBeNull();
	});

	it("resolves 'global' to any active season", () => {
		const result = getActiveSeason("tv-dumplings", FEB_14, catalog, { "tv-dumplings": "global" });
		expect(result?.id).toBe("valentine-2026");
	});

	it("tie-breaks by most-recently-created (deterministic)", () => {
		// Two overlapping active seasons — christmas was created later.
		const overlapCatalog: Record<string, Season> = {
			early: makeSeason({ id: "early", startsAt: FEB_10, endsAt: FEB_16, createdAt: 1_000 }),
			late: makeSeason({
				id: "late",
				name: "Late",
				slug: "late",
				startsAt: FEB_10,
				endsAt: FEB_16,
				createdAt: 2_000,
			}),
		};
		const result = getActiveSeason("tv-dumplings", FEB_14, overlapCatalog, {
			"tv-dumplings": "global",
		});
		expect(result?.id).toBe("late");
	});

	it("per-slug assignment wins over global (specific is checked, not global)", () => {
		// Assign valentine to the slug even though christmas is also active globally.
		// With a specific assignment, only that season is considered.
		const result = getActiveSeason(
			"tv-dumplings",
			FEB_14,
			catalog,
			{ "tv-dumplings": "valentine-2026" },
		);
		expect(result?.id).toBe("valentine-2026");
	});

	it("partial content: season active but slug absent → caller falls through", () => {
		// The season is active and assigned, but has no content for this slug.
		// getActiveSeason still returns the season; the caller decides to fall
		// through to published config when content[slug] is undefined.
		const seasonWithPartialContent = makeSeason({
			content: { "tv-noodles": { sections: [] } } as unknown as Record<
				string,
				DisplaySectionConfig
			>,
		});
		const cat = { [seasonWithPartialContent.id]: seasonWithPartialContent };
		const result = getActiveSeason(
			"tv-dumplings",
			FEB_14,
			cat,
			{ "tv-dumplings": "valentine-2026" },
		);
		expect(result?.id).toBe("valentine-2026");
		expect(result?.content?.["tv-dumplings"]).toBeUndefined();
	});
});
