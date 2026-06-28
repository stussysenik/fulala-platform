import { mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import {
  DEFAULT_SECTION_CONFIGS,
  validateSectionConfig,
  type DisplaySectionConfig,
} from "../src/lib/domain/sectionConfig";
import { getTemplate } from "../src/lib/canvas/templates";
import { validateDoc, type CanvasDoc } from "../src/lib/canvas/document";

// ---------------------------------------------------------------------------
// Demo OPERATIONS seed — the live story, not just the static menu.
//
// `seed.ts` fills the catalogue (categories + menu items). This file layers on
// the *operations* every admin dashboard renders, so a freshly-booted backend
// looks like a restaurant that has actually been running for a week:
//
//   • customerOrders      — a kitchen queue: completed, submitted, one open cart
//   • displayAnalytics     — a week of TV + mobile sessions (+ a few live now)
//   • analyticsAggregates  — the per-day rollups /admin/analytics charts
//   • eventPackages / cateringMenus / schoolMeals — the /admin/events + schedule
//   • displayLayouts       — an active display + order layout
//   • themePresets         — a default + an alternate theme
//   • dailySnapshots       — ~12 days of menu states for the /admin/states calendar
//   • syncState            — a recent successful sync
//   • page-settings        — per-screen toggles for /admin/displays
//   • section-config(+draft, +versions)  — published TV compositions with history
//   • canvas-docs(+draft) + display-channels + canvas versions — the Canvas builder
//
// Idempotent: a marker setting ("demo-ops-seeded") short-circuits a re-run.
// Pass { force: true } to wipe the demo operations and reseed from scratch.
//
// Requires the catalogue first (run seed:seedMenu, seedInfoCategories,
// seedPrintWindowCategories). Orders/events/snapshots all reference real items.
// ---------------------------------------------------------------------------

const MARKER_KEY = "demo-ops-seeded";
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

// Settings keys this seed owns (cleared by clearDemo / force).
const OWNED_SETTING_KEYS = [
  MARKER_KEY,
  "page-settings",
  "section-config",
  "section-config:draft",
  "canvas-docs",
  "canvas-docs:draft",
  "display-channels",
];

function ymd(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

async function getSetting(ctx: { db: any }, key: string) {
  return await ctx.db
    .query("siteSettings")
    .withIndex("by_key", (q: any) => q.eq("key", key))
    .first();
}

async function putSetting(ctx: { db: any }, key: string, value: unknown) {
  const row = await getSetting(ctx, key);
  if (row) {
    await ctx.db.patch(row._id, { value, updatedAt: Date.now() });
  } else {
    await ctx.db.insert("siteSettings", { key, value, updatedAt: Date.now() });
  }
}

export const seedOperations = mutation({
  args: { force: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const marker = await getSetting(ctx, MARKER_KEY);
    if (marker && !args.force) {
      return {
        message:
          "Operations already seeded. Pass { force: true } to wipe and reseed.",
      };
    }
    if (args.force) {
      await clearOperations(ctx);
    }

    const categories = await ctx.db.query("categories").collect();
    const menuItems = await ctx.db.query("menuItems").collect();
    if (menuItems.length === 0) {
      throw new Error(
        "No menu items found. Seed the catalogue first: " +
          "convex run seed:seedMenu, seed:seedInfoCategories, seed:seedPrintWindowCategories.",
      );
    }

    const now = Date.now();
    const byName = (n: string) => menuItems.find((i) => i.name === n);
    // Stable picks with graceful fallback to the first items present.
    const pick = (n: string, fallbackIdx: number) =>
      byName(n) ?? menuItems[Math.min(fallbackIdx, menuItems.length - 1)];

    const summary: Record<string, number | string> = {};

    // ---------------------------------------------------------------------
    // 1. Customer orders — a believable kitchen queue.
    // ---------------------------------------------------------------------
    type Line = {
      menuItemId: Id<"menuItems">;
      name: string;
      quantity: number;
      unitPrice: number;
      selectedModifiers?: Record<string, unknown>;
    };
    const line = (item: any, quantity: number, mods?: Record<string, unknown>): Line => ({
      menuItemId: item._id,
      name: item.name,
      quantity,
      unitPrice: item.price,
      ...(mods ? { selectedModifiers: mods } : {}),
    });
    const totals = (items: Line[]) => {
      const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
      const tax = Math.round(subtotal * 0.1);
      return { subtotal, tax, total: subtotal + tax };
    };

    const beef = pick("Fresh Noodles with Braised Beef Brisket", 6);
    const harGow = pick("Har Gow s krevetami", 0);
    const porkDumpling = pick("Steamed Pork & Chinese Cabbage Dumplings", 1);
    const eggplant = pick("Fresh Noodles with Eggplant (Vegetarian)", 8);
    const chickenNoodle = pick("Diced Chicken with Red & Green Peppers Noodles", 9);

    const orderSpecs: Array<{
      sessionId: string;
      status: "active" | "submitted" | "completed";
      tableNumber?: string;
      notes?: string;
      items: Line[];
      createdAt: number;
      updatedAt?: number;
    }> = [
      {
        sessionId: "demo-sess-completed-1",
        status: "completed",
        tableNumber: "4",
        items: [line(beef, 2, { spiceLevel: "medium" }), line(harGow, 1)],
        createdAt: now - 2 * HOUR,
        updatedAt: now - 90 * 60 * 1000,
      },
      {
        sessionId: "demo-sess-completed-2",
        status: "completed",
        tableNumber: "7",
        notes: "Allergy: no peanuts on table",
        items: [line(porkDumpling, 1), line(chickenNoodle, 2), line(eggplant, 1)],
        createdAt: now - 5 * HOUR,
        updatedAt: now - 4 * HOUR,
      },
      {
        sessionId: "demo-sess-submitted-1",
        status: "submitted",
        tableNumber: "2",
        items: [line(beef, 1, { spiceLevel: "hot" }), line(harGow, 2)],
        createdAt: now - 12 * 60 * 1000,
        updatedAt: now - 11 * 60 * 1000,
      },
      {
        sessionId: "demo-sess-submitted-2",
        status: "submitted",
        tableNumber: "9",
        notes: "Takeaway",
        items: [line(eggplant, 2)],
        createdAt: now - 6 * 60 * 1000,
        updatedAt: now - 6 * 60 * 1000,
      },
      {
        sessionId: "demo-sess-active-1",
        status: "active",
        tableNumber: "5",
        items: [line(porkDumpling, 1), line(beef, 1)],
        createdAt: now - 90 * 1000,
      },
    ];

    for (const spec of orderSpecs) {
      const { subtotal, tax, total } = totals(spec.items);
      await ctx.db.insert("customerOrders", {
        sessionId: spec.sessionId,
        status: spec.status,
        items: spec.items,
        subtotal,
        tax,
        total,
        tableNumber: spec.tableNumber,
        notes: spec.notes,
        createdAt: spec.createdAt,
        updatedAt: spec.updatedAt,
      });
    }
    summary.customerOrders = orderSpecs.length;

    // ---------------------------------------------------------------------
    // 2. Display analytics — a week of sessions, plus a few live right now.
    //    Aggregates are computed from the very sessions we insert.
    // ---------------------------------------------------------------------
    type Sess = {
      displayType: "tv" | "mobile";
      startedAt: number;
      endedAt?: number;
    };
    const sessions: Sess[] = [];
    // Never seed the future: a session that lands after `now` (e.g. today's
    // 17:00 slot when the seed runs in the morning) is skipped; one whose end
    // falls after `now` is still in progress (endedAt undefined). This keeps
    // every duration ≥ 0 regardless of what time of day the seed runs.
    const addSession = (displayType: "tv" | "mobile", startedAt: number, end: number) => {
      if (startedAt >= now) return;
      sessions.push({ displayType, startedAt, endedAt: end < now ? end : undefined });
    };
    // Deterministic-but-varied spread across the last 7 days.
    for (let d = 6; d >= 0; d--) {
      const dayStart = now - d * DAY;
      // TVs: long-running, open through the lunch + dinner service.
      for (const startHour of [10, 17]) {
        const startedAt = new Date(dayStart).setHours(startHour, 0, 0, 0);
        addSession("tv", startedAt, startedAt + 5 * HOUR);
      }
      // Mobile: bursts of short customer visits around meal times.
      const mobileCount = 4 + ((d * 3) % 5); // 4..8
      for (let m = 0; m < mobileCount; m++) {
        const hour = 11 + ((m * 2) % 9); // 11..19
        const startedAt = new Date(dayStart).setHours(hour, (m * 7) % 60, 0, 0);
        const durationMin = 2 + ((m * 5) % 9); // 2..10 min
        addSession("mobile", startedAt, startedAt + durationMin * 60 * 1000);
      }
    }
    // Guarantee a live TV + mobile session right now, anchored to `now` so the
    // "active" panel is populated no matter when the seed runs.
    sessions.push({ displayType: "tv", startedAt: now - 15 * 60 * 1000 });
    sessions.push({ displayType: "mobile", startedAt: now - 3 * 60 * 1000 });
    for (const s of sessions) {
      await ctx.db.insert("displayAnalytics", {
        sessionId: `demo-an-${s.displayType}-${s.startedAt}`,
        displayType: s.displayType,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        viewportSize:
          s.displayType === "tv"
            ? { width: 1080, height: 1920 }
            : { width: 390, height: 844 },
      });
    }
    summary.displayAnalytics = sessions.length;

    // Aggregates per (date, displayType) — mirrors analytics.aggregateDaily.
    const aggMap = new Map<
      string,
      { date: string; displayType: string; count: number; durationMs: number; hours: Record<number, number> }
    >();
    for (const s of sessions) {
      const date = ymd(s.startedAt);
      const key = `${date}|${s.displayType}`;
      const entry =
        aggMap.get(key) ??
        { date, displayType: s.displayType, count: 0, durationMs: 0, hours: {} as Record<number, number> };
      entry.count += 1;
      entry.durationMs += (s.endedAt ?? now) - s.startedAt;
      const h = new Date(s.startedAt).getHours();
      entry.hours[h] = (entry.hours[h] ?? 0) + 1;
      aggMap.set(key, entry);
    }
    for (const entry of aggMap.values()) {
      const peakHour = Object.entries(entry.hours).reduce(
        (max, [h, c]) => (c > max.c ? { h: Number(h), c } : max),
        { h: 0, c: 0 },
      ).h;
      await ctx.db.insert("analyticsAggregates", {
        date: entry.date,
        displayType: entry.displayType,
        totalSessions: entry.count,
        totalDurationMs: entry.durationMs,
        peakHour,
      });
    }
    summary.analyticsAggregates = aggMap.size;

    // ---------------------------------------------------------------------
    // 3. Event packages, catering menus, school meals.
    // ---------------------------------------------------------------------
    const itemIds = menuItems.map((i) => i._id);
    const someIds = itemIds.slice(0, Math.min(6, itemIds.length));
    const halfIds = itemIds.slice(0, Math.min(4, itemIds.length));

    await ctx.db.insert("eventPackages", {
      name: "Banquet — Family Style",
      description: "Shared dim-sum + noodle banquet for groups, served family style.",
      minGuests: 8,
      maxGuests: 20,
      pricePerPerson: 49000, // cents
      depositRequired: 200000,
      includedItems: someIds,
      isActive: true,
      createdAt: now - 30 * DAY,
    });
    await ctx.db.insert("eventPackages", {
      name: "Birthday Set",
      description: "Sweet buns + a noodle course, with a custard-bun 'cake'.",
      minGuests: 4,
      maxGuests: 12,
      pricePerPerson: 35000,
      depositRequired: 100000,
      includedItems: halfIds,
      isActive: true,
      createdAt: now - 14 * DAY,
    });
    await ctx.db.insert("eventPackages", {
      name: "Corporate Lunch (archived)",
      description: "Last quarter's office package — kept for reference.",
      minGuests: 10,
      maxGuests: 40,
      pricePerPerson: 42000,
      depositRequired: 150000,
      includedItems: someIds,
      isActive: false,
      createdAt: now - 120 * DAY,
    });
    summary.eventPackages = 3;

    await ctx.db.insert("cateringMenus", {
      name: "Office Dim Sum Tray",
      description: "Steamer trays delivered to the office — minimum 1,500 Kč.",
      minOrderAmount: 150000,
      deliveryRadius: 8,
      items: someIds,
      isActive: true,
      createdAt: now - 20 * DAY,
    });
    await ctx.db.insert("cateringMenus", {
      name: "Noodle Bar Catering",
      description: "On-site noodle station for events.",
      minOrderAmount: 300000,
      deliveryRadius: 15,
      items: halfIds,
      isActive: true,
      createdAt: now - 7 * DAY,
    });
    summary.cateringMenus = 2;

    const year = new Date(now).getFullYear();
    const weekNumber = isoWeekNumber(now);
    const days = ["monday", "tuesday", "wednesday", "thursday", "friday"] as const;
    for (let i = 0; i < days.length; i++) {
      // Rotate two items per day across the catalogue.
      const a = itemIds[(i * 2) % itemIds.length];
      const b = itemIds[(i * 2 + 1) % itemIds.length];
      await ctx.db.insert("schoolMeals", {
        weekNumber,
        year,
        dayOfWeek: days[i],
        items: [a, b],
        pricePerMeal: 12000, // cents
        isActive: true,
      });
    }
    summary.schoolMeals = days.length;

    // ---------------------------------------------------------------------
    // 4. Display layouts — one active per page type.
    // ---------------------------------------------------------------------
    await ctx.db.insert("displayLayouts", {
      layoutType: "card-grid",
      pageType: "display",
      config: {
        columnsPerRow: 2,
        showImages: true,
        showItemNumbers: false,
        categoryStyle: "header",
      },
      isActive: true,
    });
    await ctx.db.insert("displayLayouts", {
      layoutType: "traditional-chinese",
      pageType: "order",
      config: {
        showCheckboxes: true,
        showItemNumbers: true,
        showQuantityInput: true,
        colorScheme: "classic-red",
      },
      isActive: true,
    });
    summary.displayLayouts = 2;

    // ---------------------------------------------------------------------
    // 5. Theme presets.
    // ---------------------------------------------------------------------
    await ctx.db.insert("themePresets", {
      name: "Fulala Classic",
      theme: { accent: "#c8412b", paper: "#f7ece9", ink: "#1c1b19" },
      isDefault: true,
      createdAt: now - 60 * DAY,
    });
    await ctx.db.insert("themePresets", {
      name: "Jade Night",
      theme: { accent: "#1f7a5a", paper: "#10211c", ink: "#eef6f1" },
      isDefault: false,
      createdAt: now - 10 * DAY,
    });
    summary.themePresets = 2;

    // ---------------------------------------------------------------------
    // 6. Daily snapshots — ~12 days of menu states for the /admin/states
    //    calendar. Small per-day deltas make the progression visible.
    // ---------------------------------------------------------------------
    const SNAPSHOT_DAYS = 12;
    for (let d = SNAPSHOT_DAYS - 1; d >= 0; d--) {
      const ts = now - d * DAY;
      const date = ymd(ts);
      const existing = await ctx.db
        .query("dailySnapshots")
        .withIndex("by_date", (q) => q.eq("date", date))
        .first();
      if (existing) continue;
      // Clone and apply a believable delta: the featured beef noodle sold out
      // mid-week, and dumpling prices nudged up after a supplier change.
      const snapItems = menuItems.map((i) => {
        const copy: any = { ...i };
        if (d >= 3 && d <= 5 && copy.name === beef.name) copy.isAvailable = false;
        if (d <= 6 && copy.name === harGow.name) copy.price = copy.price + 10;
        return copy;
      });
      await ctx.db.insert("dailySnapshots", {
        date,
        snapshot: { categories, menuItems: snapItems },
        createdAt: ts,
      });
    }
    summary.dailySnapshots = SNAPSHOT_DAYS;

    // ---------------------------------------------------------------------
    // 7. Sync state — a recent successful sync.
    // ---------------------------------------------------------------------
    const existingSync = await ctx.db.query("syncState").first();
    if (existingSync) {
      await ctx.db.patch(existingSync._id, {
        lastSyncAt: now - 8 * 60 * 1000,
        status: "idle",
        errorMessage: undefined,
      });
    } else {
      await ctx.db.insert("syncState", {
        lastSyncAt: now - 8 * 60 * 1000,
        status: "idle",
      });
    }
    summary.syncState = 1;

    // ---------------------------------------------------------------------
    // 8. Per-screen page settings for /admin/displays.
    // ---------------------------------------------------------------------
    await putSetting(ctx, "page-settings", {
      "tv-dumplings": { isActive: true, showImages: true, showChinese: true, showAllergens: true },
      "tv-noodles": { isActive: true, showImages: true, showChinese: true, showAllergens: false },
      "tv-info": { isActive: true, showImages: true, showChinese: true },
      home: { showImages: true, showChinese: true, showAllergens: true },
    });
    summary.pageSettings = "tv-dumplings, tv-noodles, tv-info, home";

    // ---------------------------------------------------------------------
    // 9. Section compositions — published + draft + version history.
    //    Lights up /admin/displays composer and /admin/states "Published".
    // ---------------------------------------------------------------------
    const SLUGS = ["tv-noodles", "tv-dumplings", "tv-info"];
    const published: Record<string, DisplaySectionConfig> = {};
    for (const slug of SLUGS) {
      const config = DEFAULT_SECTION_CONFIGS[slug];
      const errs = validateSectionConfig(config);
      if (errs.length) throw new Error(`Bad default config for ${slug}: ${errs.join("; ")}`);
      published[slug] = config;
    }
    await putSetting(ctx, "section-config", published);

    // A dirty draft on tv-noodles: same composition + an announcement banner.
    const noodlesDraft: DisplaySectionConfig = {
      sections: [
        ...DEFAULT_SECTION_CONFIGS["tv-noodles"].sections,
        {
          id: "promo-banner",
          type: "text-banner",
          props: { text: "Winter special — beef brisket noodles", textLocal: "Zimní speciál", style: "accent" },
          visible: true,
        },
      ],
    };
    const draftErrs = validateSectionConfig(noodlesDraft);
    if (draftErrs.length) throw new Error(`Bad draft: ${draftErrs.join("; ")}`);
    await putSetting(ctx, "section-config:draft", { "tv-noodles": noodlesDraft });

    // Version history (append-only black box). Newer notes, dense per slug.
    const sectionVersionPlan: Array<{ slug: string; version: number; note: string; ageDays: number }> = [
      { slug: "tv-noodles", version: 1, note: "Initial noodle board", ageDays: 21 },
      { slug: "tv-noodles", version: 2, note: "Reordered for lunch service", ageDays: 9 },
      { slug: "tv-noodles", version: 3, note: "Current", ageDays: 1 },
      { slug: "tv-dumplings", version: 1, note: "Initial dumpling board", ageDays: 18 },
      { slug: "tv-dumplings", version: 2, note: "Current", ageDays: 4 },
      { slug: "tv-info", version: 1, note: "Info, extras & drinks", ageDays: 6 },
    ];
    for (const p of sectionVersionPlan) {
      await ctx.db.insert("displayVersions", {
        slug: p.slug,
        settings: published[p.slug],
        version: p.version,
        publishedAt: now - p.ageDays * DAY,
        note: p.note,
        kind: "sections",
      });
    }
    summary.sectionVersions = sectionVersionPlan.length;

    // ---------------------------------------------------------------------
    // 10. Canvas designs — published + drafts + channels + version history.
    //     Lights up /admin/canvas and /admin/states "Canvas".
    // ---------------------------------------------------------------------
    const designSpecs: Array<{ screen: string; docId: string; templateId: string; live: boolean; publish: boolean }> = [
      { screen: "tv-noodles", docId: "tv-noodles-design-1", templateId: "tv-display", live: true, publish: true },
      { screen: "tv-noodles", docId: "tv-noodles-design-2", templateId: "picture-grid", live: false, publish: false },
      { screen: "tv-dumplings", docId: "tv-dumplings-design-1", templateId: "photo-board", live: true, publish: true },
      { screen: "tv-info", docId: "tv-info-design-1", templateId: "list-menu", live: false, publish: true },
    ];

    const canvasPublished: Record<string, CanvasDoc> = {};
    const canvasDrafts: Record<string, CanvasDoc> = {};
    const channels: Record<string, { liveDocId: string | null; designIds: string[]; activateAt?: number }> = {};

    for (const spec of designSpecs) {
      const template = getTemplate(spec.templateId);
      if (!template) throw new Error(`Unknown template ${spec.templateId}`);
      const doc = template.build(spec.docId);
      doc.name = `${spec.screen.replace("tv-", "")} · ${template.label}`;
      const errs = validateDoc(doc);
      if (errs.length) throw new Error(`Bad canvas doc ${spec.docId}: ${errs.join("; ")}`);

      canvasDrafts[spec.docId] = doc; // every design has an editable draft
      if (spec.publish) canvasPublished[spec.docId] = doc;

      const ch = channels[spec.screen] ?? { liveDocId: null, designIds: [] };
      ch.designIds = ch.designIds.includes(spec.docId) ? ch.designIds : [...ch.designIds, spec.docId];
      if (spec.live && spec.publish) ch.liveDocId = spec.docId;
      channels[spec.screen] = ch;
    }

    await putSetting(ctx, "canvas-docs", canvasPublished);
    await putSetting(ctx, "canvas-docs:draft", canvasDrafts);
    await putSetting(ctx, "display-channels", channels);

    // Canvas version history (kind="canvas"), dense per docId.
    const canvasVersionPlan: Array<{ docId: string; version: number; note: string; ageDays: number }> = [
      { docId: "tv-noodles-design-1", version: 1, note: "First TV board", ageDays: 8 },
      { docId: "tv-noodles-design-1", version: 2, note: "Tighter heading", ageDays: 2 },
      { docId: "tv-dumplings-design-1", version: 1, note: "Photo board", ageDays: 5 },
      { docId: "tv-info-design-1", version: 1, note: "Printed list (staged)", ageDays: 3 },
    ];
    for (const p of canvasVersionPlan) {
      const doc = canvasPublished[p.docId];
      if (!doc) continue;
      await ctx.db.insert("displayVersions", {
        slug: p.docId,
        settings: doc,
        version: p.version,
        publishedAt: now - p.ageDays * DAY,
        note: p.note,
        kind: "canvas",
      });
    }
    summary.canvasDesigns = designSpecs.length;
    summary.canvasVersions = canvasVersionPlan.length;

    // Mark seeded.
    await putSetting(ctx, MARKER_KEY, { seededAt: now });

    return { message: "Demo operations seeded.", ...summary };
  },
});

// ISO-8601 week number for a timestamp.
function isoWeekNumber(ms: number): number {
  const d = new Date(Date.UTC(new Date(ms).getFullYear(), new Date(ms).getMonth(), new Date(ms).getDate()));
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThu = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const fday = (firstThu.getUTCDay() + 6) % 7;
  firstThu.setUTCDate(firstThu.getUTCDate() - fday + 3);
  return 1 + Math.round((d.getTime() - firstThu.getTime()) / (7 * 864e5));
}

// Shared teardown for the operational data this file owns. Leaves the
// catalogue (categories/menuItems/menuArchive) untouched.
async function clearOperations(ctx: { db: any }) {
  const tables = [
    "customerOrders",
    "displayAnalytics",
    "analyticsAggregates",
    "eventPackages",
    "cateringMenus",
    "schoolMeals",
    "displayLayouts",
    "themePresets",
    "dailySnapshots",
    "displayVersions",
    "syncState",
  ];
  for (const table of tables) {
    const rows = await ctx.db.query(table as any).collect();
    for (const row of rows) await ctx.db.delete(row._id);
  }
  for (const key of OWNED_SETTING_KEYS) {
    const row = await getSetting(ctx, key);
    if (row) await ctx.db.delete(row._id);
  }
}

// Remove all demo operations (and the owned siteSettings keys). Safe to run
// any time; the menu catalogue is preserved.
export const clearDemo = mutation({
  args: {},
  handler: async (ctx) => {
    await clearOperations(ctx);
    return { message: "Demo operations cleared (catalogue preserved)." };
  },
});
