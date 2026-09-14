import { query, mutation } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import { requireRole, MANAGER_PLUS } from "./auth";

// Currency types
type CurrencyCode = "CZK" | "EUR" | "USD" | "CNY";
type CurrencyDisplayMode = "single" | "multi" | "toggle";

interface ExchangeRates {
  CZK: number;
  EUR: number;
  USD: number;
  CNY: number;
}

interface CurrencyConfig {
  baseCurrency: CurrencyCode;
  displayCurrencies: CurrencyCode[];
  displayMode: CurrencyDisplayMode;
  rates: ExchangeRates;
  showSymbols: boolean;
  compactMode: boolean;
}

// Theme configuration type (matches TypeScript interface from plan)
export interface ThemeConfig {
  fonts: {
    headline: string;
    body: string;
    price: string;
  };
  typography: {
    headlineSize: string;
    subheadlineSize: string;
    bodySize: string;
    priceSize: string;
    allergenSize: string;
    lineSpacing: number;
  };
  colors: {
    text: string;
    textMuted: string;
    price: string;
    background: string;
    surface: string;
    accent: string;
    available: string;
    unavailable: string;
    border: string;
  };
  spacing: {
    scale: number;
    itemGap: string;
    categoryGap: string;
  };
  display: {
    showCurrencySymbol: boolean;
    priceAlignment: "left" | "right" | "dots";
    showImages: boolean;
    imageSize: "small" | "medium" | "large";
  };
  tv: {
    scaleFactor: number;
    columnCount: number;
  };
  currency: CurrencyConfig;
}

// Default theme - Fulala style
export const defaultTheme: ThemeConfig = {
  fonts: {
    headline: "Cormorant Garamond, serif",
    body: "Inter, sans-serif",
    price: "DM Mono, monospace",
  },
  typography: {
    headlineSize: "1.75rem",
    subheadlineSize: "1.25rem",
    bodySize: "1rem",
    priceSize: "1.125rem",
    allergenSize: "0.8125rem",
    lineSpacing: 1.6,
  },
  colors: {
    text: "#2C2C2C",
    textMuted: "#6B6B6B",
    price: "#16a34a",
    background: "#FFFFFF",
    surface: "#FFFFFF",
    accent: "#E83636",
    available: "#2d5016",
    unavailable: "#dc2626",
    border: "#E8E8E4",
  },
  spacing: {
    scale: 1.25,
    itemGap: "1.25rem",
    categoryGap: "2.5rem",
  },
  display: {
    showCurrencySymbol: true,
    priceAlignment: "right",
    showImages: true,
    imageSize: "large",
  },
  tv: {
    scaleFactor: 1.5,
    columnCount: 3,
  },
  currency: {
    baseCurrency: "CZK",
    displayCurrencies: ["CZK", "EUR"],
    displayMode: "single",
    rates: { CZK: 1, EUR: 0.039, USD: 0.042, CNY: 0.31 },
    showSymbols: true,
    compactMode: true,
  },
};

// Get theme settings
export const getTheme = query({
  args: {},
  handler: async (ctx): Promise<ThemeConfig> => {
    const settings = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "theme"))
      .first();

    if (!settings) {
      return defaultTheme;
    }

    return settings.value as ThemeConfig;
  },
});

// Update theme settings
export const updateTheme = mutation({
  args: {
    token: v.optional(v.string()),
    theme: v.any(),
  },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const existing = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "theme"))
      .first();

    const themeValue = args.theme as ThemeConfig;

    if (existing) {
      await ctx.db.patch(existing._id, {
        value: themeValue,
        updatedAt: Date.now(),
      });
      return existing._id;
    } else {
      return await ctx.db.insert("siteSettings", {
        key: "theme",
        value: themeValue,
        updatedAt: Date.now(),
      });
    }
  },
});

// Save theme as preset
export const savePreset = mutation({
  args: {
    token: v.optional(v.string()),
    name: v.string(),
    theme: v.any(),
    isDefault: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const existing = await ctx.db
      .query("themePresets")
      .withIndex("by_name", (q) => q.eq("name", args.name))
      .first();

    const themeValue = args.theme as ThemeConfig;

    if (existing) {
      await ctx.db.patch(existing._id, {
        theme: themeValue,
        isDefault: args.isDefault ?? false,
      });
      return existing._id;
    } else {
      return await ctx.db.insert("themePresets", {
        name: args.name,
        theme: themeValue,
        isDefault: args.isDefault ?? false,
        createdAt: Date.now(),
      });
    }
  },
});

// Get all presets
export const getPresets = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("themePresets").collect();
  },
});

// Get preset by name
export const getPreset = query({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("themePresets")
      .withIndex("by_name", (q) => q.eq("name", args.name))
      .first();
  },
});

// Delete preset
export const deletePreset = mutation({
  args: { token: v.optional(v.string()), name: v.string() },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const preset = await ctx.db
      .query("themePresets")
      .withIndex("by_name", (q) => q.eq("name", args.name))
      .first();

    if (preset) {
      await ctx.db.delete(preset._id);
      return true;
    }
    return false;
  },
});

// Load preset and apply as current theme
export const loadPreset = mutation({
  args: { token: v.optional(v.string()), name: v.string() },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const preset = await ctx.db
      .query("themePresets")
      .withIndex("by_name", (q) => q.eq("name", args.name))
      .first();

    if (!preset) {
      throw new Error(`Preset "${args.name}" not found`);
    }

    const existing = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "theme"))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        value: preset.theme,
        updatedAt: Date.now(),
      });
      return existing._id;
    } else {
      return await ctx.db.insert("siteSettings", {
        key: "theme",
        value: preset.theme,
        updatedAt: Date.now(),
      });
    }
  },
});

const CZ_TZ = 'Europe/Prague';

/** Format a Date as YYYY-MM-DD in the target timezone (default Prague). */
function ymdInTZ(d: Date, tz: string = CZ_TZ): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

/**
 * Compute the current week (Monday–Sunday, Europe/Prague). Used as the
 * automatic fallback when no manual override covers today, and to
 * pre-populate the admin form so staff always see a current starting
 * point. All arithmetic stays in UTC once we have the local YYYY-MM-DD,
 * avoiding weekday:'numeric' (unsupported in Convex's V8 runtime).
 */
function computeCurrentWeek(tz: string = CZ_TZ) {
  const now = new Date();
  const [y, m, d] = ymdInTZ(now, tz).split('-').map(Number);

  // Day of week (0=Sun … 6=Sat) for that local calendar date.
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  // Shift back to Monday: Sun(0) → -6, Mon(1) → 0, Sat(6) → -5.
  const diffToMonday = dow === 0 ? -6 : 1 - dow;

  const monday = new Date(Date.UTC(y, m - 1, d + diffToMonday));
  const sunday = new Date(Date.UTC(y, m - 1, d + diffToMonday + 6));

  // Week-of-month (1-5): which Monday-starting week this is within
  // the month. The partial days before the first Monday count as
  // week 1, so the first full Mon-Sun week is week 2 (matching how
  // restaurants cycle menus within a month).
  const firstDayOfMonth = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const partialWeek = firstDayOfMonth === 1 ? 0 : 1; // 1=Mon, so 0 if 1st is Monday
  const weekNumber = Math.floor((monday.getUTCDate() - 1) / 7) + 1 + partialWeek;

  return {
    weekNumber,
    monthLabel: monday.toLocaleString('en-US', { timeZone: 'UTC', month: 'long' }),
    year: monday.getUTCFullYear(),
    startDate: ymdInTZ(monday, 'UTC'),
    endDate: ymdInTZ(sunday, 'UTC'),
  };
}

/**
 * Returns the stored manual override if it covers today, otherwise
 * the auto-computed current week (Mon–Sun, Europe/Prague). The TV
 * signage and the public site header both read from here, so the
 * week rolls over automatically — no staff action required.
 */
export const getMenuSchedule = query({
  args: {},
  handler: async (ctx) => {
    const today = ymdInTZ(new Date());

    const settings = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "menu-schedule"))
      .first();

    if (settings) {
      const s = settings.value as {
        weekNumber: number;
        monthLabel: string;
        year: number;
        startDate: string;
        endDate: string;
      };
      // Respect a manual override only while it is still current.
      if (s.startDate && s.endDate && today >= s.startDate && today <= s.endDate) {
        return s;
      }
    }

    return computeCurrentWeek();
  },
});

// Update menu schedule
export const updateMenuSchedule = mutation({
  args: { token: v.optional(v.string()), schedule: v.any() },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const existing = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "menu-schedule"))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        value: args.schedule,
        updatedAt: Date.now(),
      });
      return existing._id;
    } else {
      return await ctx.db.insert("siteSettings", {
        key: "menu-schedule",
        value: args.schedule,
        updatedAt: Date.now(),
      });
    }
  },
});

// Get customer info
export const getCustomerInfo = query({
  args: {},
  handler: async (ctx) => {
    const settings = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "customer-info"))
      .first();
    if (!settings) return null;
    return settings.value as {
      sections: {
        title: string;
        titleLocal?: string;
        description: string;
        descriptionLocal?: string;
      }[];
    };
  },
});

// Get animations enabled setting
export const getAnimationsEnabled = query({
  args: {},
  handler: async (ctx) => {
    const settings = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "animations-enabled"))
      .first();
    if (!settings) return true;
    return settings.value as boolean;
  },
});

// Update animations enabled setting
export const updateAnimationsEnabled = mutation({
  args: { token: v.optional(v.string()), enabled: v.boolean() },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const existing = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "animations-enabled"))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        value: args.enabled,
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("siteSettings", {
        key: "animations-enabled",
        value: args.enabled,
        updatedAt: Date.now(),
      });
    }
  },
});

// Ordering kill switch. The /order page is deployed dark: until staff flip
// this on from /admin, customers see a "coming soon" screen and no order
// mutations are reachable from the UI. Defaults to FALSE (unlike animations)
// because an unconfigured deployment must never accept orders.
export const getOrderingEnabled = query({
  args: {},
  handler: async (ctx) => {
    const settings = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "ordering-enabled"))
      .first();
    if (!settings) return false;
    return settings.value as boolean;
  },
});

export const updateOrderingEnabled = mutation({
  args: { token: v.optional(v.string()), enabled: v.boolean() },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const existing = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "ordering-enabled"))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        value: args.enabled,
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("siteSettings", {
        key: "ordering-enabled",
        value: args.enabled,
        updatedAt: Date.now(),
      });
    }
  },
});

/**
 * How long before an order is DUE the kitchen may start it. This is the rule
 * that makes preorder possible: a 19:00 order appears on the board at 18:15,
 * not at 11:00 when it was placed. `dine_in` is due now, so it is never held.
 */
export const DEFAULT_PREP_LEAD_MINUTES = 45;

/**
 * The prep lead window, from settings, falling back to the shipped default.
 * The kitchen board holds preorders with it and the command center cuts its
 * urgency bands from it — one read so the two surfaces cannot disagree.
 */
export async function prepLeadMinutes(ctx: QueryCtx): Promise<number> {
  const setting = await ctx.db
    .query("siteSettings")
    .withIndex("by_key", (q) => q.eq("key", "prep-lead-minutes"))
    .first();
  const value = setting?.value;
  return typeof value === "number" && value > 0 ? value : DEFAULT_PREP_LEAD_MINUTES;
}

export const getPrepLeadMinutes = query({
  args: {},
  handler: async (ctx) => prepLeadMinutes(ctx),
});

export const updatePrepLeadMinutes = mutation({
  args: { token: v.optional(v.string()), minutes: v.number() },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    if (!Number.isFinite(args.minutes) || args.minutes <= 0) {
      throw new Error("Prep lead time must be a positive number of minutes");
    }
    const existing = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "prep-lead-minutes"))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, { value: args.minutes, updatedAt: Date.now() });
    } else {
      await ctx.db.insert("siteSettings", {
        key: "prep-lead-minutes",
        value: args.minutes,
        updatedAt: Date.now(),
      });
    }
  },
});

// ---------------------------------------------------------------------------
// Per-page display settings
//
// Each public/TV page (identified by its route slug, e.g. "tv-dumplings") can
// carry its own lightweight overrides without touching the global theme or the
// menu items themselves. This is what powers "hide the images on this one
// screen" and similar per-display tweaks the staff make on a rolling basis.
//
// Stored as a single siteSettings row (key="page-settings") holding a map of
// slug -> PageSettings, so reads are one document and writes are atomic patches.
// ---------------------------------------------------------------------------

export interface PageSettings {
  showImages?: boolean; // hide/show item photos on this page (default: show)
  showChinese?: boolean; // hide/show Chinese characters (default: show)
  showAllergens?: boolean; // hide/show allergen badges (default: show)
  isActive?: boolean; // display master switch: false = standby screen (default: on)
  layout?: 'list' | 'bento'; // item layout mode (default: list)
}

const PAGE_SETTINGS_KEY = "page-settings";

// Get the full slug -> settings map (empty object if never configured).
export const getPageSettings = query({
  args: {},
  handler: async (ctx): Promise<Record<string, PageSettings>> => {
    const settings = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", PAGE_SETTINGS_KEY))
      .first();
    if (!settings) return {};
    return (settings.value as Record<string, PageSettings>) ?? {};
  },
});

// Patch one page's settings, merging into any existing values for that slug.
// Only the provided fields are changed; everything else is preserved.
export const updatePageSetting = mutation({
  args: {
    token: v.optional(v.string()),
    slug: v.string(),
    patch: v.object({
      showImages: v.optional(v.boolean()),
      showChinese: v.optional(v.boolean()),
      showAllergens: v.optional(v.boolean()),
      isActive: v.optional(v.boolean()),
      layout: v.optional(v.union(v.literal('list'), v.literal('bento'))),
    }),
  },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const existing = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", PAGE_SETTINGS_KEY))
      .first();

    const current: Record<string, PageSettings> = existing
      ? ((existing.value as Record<string, PageSettings>) ?? {})
      : {};

    const merged: Record<string, PageSettings> = {
      ...current,
      [args.slug]: { ...(current[args.slug] ?? {}), ...args.patch },
    };

    if (existing) {
      await ctx.db.patch(existing._id, {
        value: merged,
        updatedAt: Date.now(),
      });
      return existing._id;
    }
    return await ctx.db.insert("siteSettings", {
      key: PAGE_SETTINGS_KEY,
      value: merged,
      updatedAt: Date.now(),
    });
  },
});

// ---------------------------------------------------------------------------
// Holiday decor preferences
//
// The holiday engine (src/lib/domain/holidays.ts) only computes what's
// active; whether a holiday actually decorates the displays is an explicit
// per-holiday decision made once in the dashboard and remembered here:
//   key "holiday-prefs" -> { [holidayKey]: "enabled" | "dismissed" }
// No decision = the dashboard introduces the holiday and asks. Displays
// never decorate without an "enabled" record.
// ---------------------------------------------------------------------------

const HOLIDAY_PREFS_KEY = "holiday-prefs";

export type HolidayPref = "enabled" | "dismissed";

export const getHolidayPrefs = query({
  args: {},
  handler: async (ctx): Promise<Record<string, HolidayPref>> => {
    const settings = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", HOLIDAY_PREFS_KEY))
      .first();
    if (!settings) return {};
    return (settings.value as Record<string, HolidayPref>) ?? {};
  },
});

export const setHolidayPref = mutation({
  args: {
    token: v.optional(v.string()),
    holidayKey: v.string(),
    status: v.union(v.literal("enabled"), v.literal("dismissed")),
  },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const existing = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", HOLIDAY_PREFS_KEY))
      .first();
    const current: Record<string, HolidayPref> = existing
      ? ((existing.value as Record<string, HolidayPref>) ?? {})
      : {};
    const merged = { ...current, [args.holidayKey]: args.status };
    if (existing) {
      await ctx.db.patch(existing._id, { value: merged, updatedAt: Date.now() });
      return existing._id;
    }
    return await ctx.db.insert("siteSettings", {
      key: HOLIDAY_PREFS_KEY,
      value: merged,
      updatedAt: Date.now(),
    });
  },
});

// Forget all holiday decisions — every holiday gets introduced again.
export const resetHolidayPrefs = mutation({
  args: { token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const existing = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", HOLIDAY_PREFS_KEY))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, { value: {}, updatedAt: Date.now() });
    }
  },
});

// Reset to default theme
export const resetTheme = mutation({
  args: { token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, MANAGER_PLUS);
    const existing = await ctx.db
      .query("siteSettings")
      .withIndex("by_key", (q) => q.eq("key", "theme"))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        value: defaultTheme,
        updatedAt: Date.now(),
      });
      return existing._id;
    } else {
      return await ctx.db.insert("siteSettings", {
        key: "theme",
        value: defaultTheme,
        updatedAt: Date.now(),
      });
    }
  },
});
