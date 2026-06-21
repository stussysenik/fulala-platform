/**
 * Canonical unified schema — the SINGLE source of truth for the whole Fulala
 * platform (`fulala.cz`, `fulala.cz/menu`, admin, TV displays). It is the
 * **superset** that replaces three divergent legacy schemas:
 *
 *   - `apps/web-menu/convex`  (live menu + TV + QR ordering)
 *   - `apps/web-site/convex`  (marketing + reservations + admin)
 *   - this backend's earlier draft (ordering core only)
 *
 * "Superset" does NOT mean a union of every legacy table — the same concept was
 * modeled three different ways (three order models, two `categories`, two
 * `qrCodes`…). For each *concept* we keep ONE canonical table and fold the
 * others' useful fields in as optionals. See docs/ARCHITECTURE.md §1–2 and
 * docs/DATABASE.md for the table-by-table reconciliation + migration map.
 *
 * Canonical decisions (binding):
 *   - Money is integer haléř (`Cents`), stored as `number`. Legacy whole-CZK
 *     values are ×100 at migration; the schema is always Cents.
 *   - Names are `{cs, en, zh?}`; legacy flat `title`/`nameLocal`/`nameChinese`
 *     map into it at migration.
 *   - Orders use `orders` + a separate `orderItems` table; legacy embedded
 *     `items[]` and `customerOrders` collapse into this.
 *   - VAT is one singleton (`vatConfig`), snapshotted onto each order/line.
 *   - Auth is Convex Auth (`authTables`); legacy `adminUsers`/`adminSessions`
 *     and the password-hash `users` table are retired (fixes F4).
 */
import { defineSchema, defineTable } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { v } from "convex/values";
import {
  fulfillment,
  orderSource,
  orderStatus,
  paymentStatus,
  qrCodeType,
  reservationStatus,
  reservationType,
  sessionStatus,
  settlementMethod,
  tableShape,
  tableStatus,
  userRole,
  vatSnapshot,
} from "./validators";

const i18n = v.object({
  cs: v.string(),
  en: v.string(),
  zh: v.optional(v.string()),
});

export default defineSchema({
  // ---- Auth (Convex Auth) ---------------------------------------------------
  // authTables provides authAccounts/authSessions/authVerificationCodes/etc.
  // We override its `users` table to add restaurant roles (fixes F4: no more
  // SHA-256 passwordHash — Convex Auth stores credentials in authAccounts).
  ...authTables,
  users: defineTable({
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    phone: v.optional(v.string()),
    phoneVerificationTime: v.optional(v.number()),
    image: v.optional(v.string()),
    isAnonymous: v.optional(v.boolean()),
    // ---- Fulala extensions ----
    role: v.optional(userRole),
    isActive: v.optional(v.boolean()),
    lastLoginAt: v.optional(v.number()),
  }).index("email", ["email"]),

  // ---- Menu -----------------------------------------------------------------
  categories: defineTable({
    slug: v.string(),
    name: i18n,
    sortOrder: v.number(),
    isActive: v.boolean(),
    // Carried from legacy display copy (optional; not all categories use these).
    subtitle: v.optional(v.string()), // e.g. "Starters / Předkrmy"
    description: v.optional(v.string()),
  }).index("by_sort", ["sortOrder"]),

  menuItems: defineTable({
    categoryId: v.id("categories"),
    name: i18n,
    description: v.optional(v.string()),
    /** Base gross price in Cents (VAT-inclusive). */
    price: v.number(),
    /** Multi-tier pricing (e.g. dumplings 4ks/6ks/12ks), prices in Cents. */
    priceTiers: v.optional(
      v.array(v.object({ label: v.string(), price: v.number() })),
    ),
    /** Paid modifier groups; a paid value can't exist without its priceDelta. */
    optionGroups: v.optional(
      v.array(
        v.object({
          key: v.string(),
          label: v.string(),
          required: v.boolean(),
          multiple: v.boolean(),
          values: v.array(
            v.object({
              value: v.string(),
              label: v.optional(v.string()),
              priceDelta: v.optional(v.number()), // Cents
              isDefault: v.optional(v.boolean()),
            }),
          ),
        }),
      ),
    ),
    allergens: v.optional(v.array(v.number())), // EU allergen numbers
    /** Per-item VAT override in basis points; defaults to vatConfig. */
    vatRateBps: v.optional(v.number()),
    isAvailable: v.boolean(),
    sortOrder: v.number(),
    imageId: v.optional(v.id("_storage")),
    itemCode: v.optional(v.string()), // dim-sum numbering: "S1", "F2"
    // ---- Display/merchandising fields carried from the menu app ----
    dietaryTags: v.optional(v.array(v.string())), // vegan, halal, gluten-free…
    isFeatured: v.optional(v.boolean()),
    isSweet: v.optional(v.boolean()),
    portionGrams: v.optional(v.number()),
    servingSize: v.optional(v.string()),
    nutritionalHighlights: v.optional(v.array(v.string())),
  }).index("by_category", ["categoryId", "sortOrder"]),

  // ---- Orders ---------------------------------------------------------------
  orders: defineTable({
    orderNumber: v.string(),
    source: orderSource,
    fulfillment,
    status: orderStatus,
    tableId: v.optional(v.id("tables")),
    sessionId: v.optional(v.id("tableSessions")),
    subtotal: v.number(), // Cents
    tax: v.number(), // Cents
    total: v.number(), // Cents
    vatSnapshot,
    paymentStatus,
    settlementMethod: v.optional(settlementMethod),
    /** Denormalized "still live on the board" flag for a cheap range scan. */
    isOpen: v.boolean(),
    /** Optimistic-concurrency token: first writer wins, loser retries. */
    stateVersion: v.number(),
    dayKey: v.string(), // Prague-local YYYY-MM-DD
    customerName: v.optional(v.string()),
    customerContact: v.optional(v.string()),
    notes: v.optional(v.string()),
    submittedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
  })
    .index("by_active", ["isOpen", "status"])
    .index("by_session", ["sessionId", "status"])
    .index("by_table", ["tableId"])
    .index("by_order_number", ["orderNumber"])
    .index("by_day", ["dayKey", "status"]),

  orderItems: defineTable({
    orderId: v.id("orders"),
    menuItemId: v.optional(v.id("menuItems")),
    // Snapshots survive menu edits/deletes — historical orders never mutate.
    name: v.string(),
    unitPrice: v.number(), // Cents
    quantity: v.number(),
    selections: v.optional(
      v.array(v.object({ groupKey: v.string(), value: v.string(), priceDelta: v.number() })),
    ),
    vatRateBps: v.number(),
    lineSubtotal: v.number(),
    lineTax: v.number(),
    lineTotal: v.number(),
    sortOrder: v.number(),
  }).index("by_order", ["orderId", "sortOrder"]),

  // ---- Payments -------------------------------------------------------------
  payments: defineTable({
    orderId: v.id("orders"),
    provider: v.string(), // "stub" | "stripe"
    status: paymentStatus,
    amount: v.number(), // Cents
    currency: v.string(), // "czk"
    intentId: v.optional(v.string()), // gateway PaymentIntent id
    clientSecret: v.optional(v.string()),
    idempotencyKey: v.string(), // `${orderId}:${attempt}`
    error: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_order", ["orderId"])
    .index("by_intent", ["provider", "intentId"]),

  /** Dedupe ledger so a duplicate/retried webhook can't double-apply. */
  webhookEvents: defineTable({
    provider: v.string(),
    eventId: v.string(),
    rank: v.number(), // monotonic guard against out-of-order delivery
    processedAt: v.number(),
  }).index("by_event", ["provider", "eventId"]),

  // ---- Tables / QR / Floor --------------------------------------------------
  tables: defineTable({
    label: v.string(),
    capacity: v.number(),
    status: tableStatus,
    qrCodeId: v.optional(v.id("qrCodes")),
    isActive: v.boolean(),
    // Carried from the site app's floor-plan editor (optional).
    shape: v.optional(tableShape),
    position: v.optional(
      v.object({
        x: v.number(),
        y: v.number(),
        width: v.number(),
        height: v.number(),
        rotation: v.optional(v.number()),
      }),
    ),
    floorId: v.optional(v.id("floorPlans")),
  })
    .index("by_status", ["status"])
    .index("by_floor", ["floorId", "label"])
    .index("by_active", ["isActive"]),

  tableSessions: defineTable({
    tableId: v.id("tables"),
    status: sessionStatus,
    guestTokens: v.array(v.string()),
    openedAt: v.number(),
    lastActivityAt: v.number(),
    closedAt: v.optional(v.number()),
  }).index("by_table_open", ["tableId", "status"]),

  qrCodes: defineTable({
    code: v.string(), // public token in the URL
    tableId: v.optional(v.id("tables")),
    isActive: v.boolean(),
    scansCount: v.number(),
    createdAt: v.number(),
    rotatedAt: v.optional(v.number()),
    // Carried from the site app: typed QR + full URL + last-scan stamp.
    type: v.optional(qrCodeType),
    url: v.optional(v.string()),
    lastScannedAt: v.optional(v.number()),
  })
    .index("by_code", ["code"])
    .index("by_table", ["tableId"])
    .index("by_type", ["type", "isActive"]),

  qrScans: defineTable({
    qrCodeId: v.id("qrCodes"),
    sessionId: v.optional(v.id("tableSessions")),
    scannedAt: v.number(),
  }).index("by_code", ["qrCodeId"]),

  floorPlans: defineTable({
    name: v.string(),
    width: v.number(), // canvas px
    height: v.number(),
    backgroundImage: v.optional(v.id("_storage")),
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_active", ["isActive"])
    .index("by_name", ["name"]),

  // ---- Reservations (site) --------------------------------------------------
  reservations: defineTable({
    reservationType: v.optional(reservationType), // "table" default
    tableId: v.optional(v.id("tables")),
    guestName: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    partySize: v.number(),
    date: v.string(), // "2026-06-21"
    timeSlot: v.string(), // "18:00"
    endTime: v.optional(v.string()),
    eventType: v.optional(v.string()), // space bookings: party/meeting/…
    status: reservationStatus,
    notes: v.optional(v.string()),
    specialRequests: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    confirmedAt: v.optional(v.number()),
  })
    .index("by_date", ["date", "timeSlot"])
    .index("by_table", ["tableId", "date"])
    .index("by_status", ["status", "date"])
    .index("by_phone", ["phone"]),

  // ---- CMS / media (site) ---------------------------------------------------
  /** Canonical image registry — every blob gets a queryable, exportable row. */
  media: defineTable({
    storageId: v.id("_storage"),
    filename: v.string(),
    contentType: v.string(),
    uploadedAt: v.number(),
    alt: v.optional(v.string()),
  }).index("by_upload", ["uploadedAt"]),

  galleryItems: defineTable({
    mediaId: v.id("media"),
    category: v.string(), // food/interior/team/events
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    isFeatured: v.boolean(),
    sortOrder: v.number(),
    createdAt: v.number(),
  })
    .index("by_category", ["category", "sortOrder"])
    .index("by_featured", ["isFeatured", "sortOrder"])
    .index("by_sort", ["sortOrder"]),

  storyContent: defineTable({
    section: v.string(), // intro/origin/team/values
    title: v.string(),
    content: v.string(), // markdown/plain
    image: v.optional(v.id("_storage")),
    sortOrder: v.number(),
  }).index("by_section", ["section", "sortOrder"]),

  // ---- Display / TV (menu app) ----------------------------------------------
  displayLayouts: defineTable({
    layoutType: v.union(
      v.literal("standard-list"),
      v.literal("dim-sum-grid"),
      v.literal("card-grid"),
      v.literal("traditional-chinese"),
    ),
    pageType: v.optional(
      v.union(v.literal("display"), v.literal("order")),
    ),
    config: v.object({
      columnsPerRow: v.optional(v.number()),
      showCheckboxes: v.optional(v.boolean()),
      showItemNumbers: v.optional(v.boolean()),
      showImages: v.optional(v.boolean()),
      categoryStyle: v.optional(
        v.union(v.literal("header"), v.literal("tabs"), v.literal("colored")),
      ),
      showQuantityInput: v.optional(v.boolean()),
      colorScheme: v.optional(
        v.union(
          v.literal("classic-red"),
          v.literal("jade-green"),
          v.literal("gold"),
        ),
      ),
    }),
    isActive: v.boolean(),
  })
    .index("by_active", ["isActive"])
    .index("by_page_type", ["pageType", "isActive"]),

  /** Append-only publish log for display pages: one row per publish. */
  displayVersions: defineTable({
    slug: v.string(),
    settings: v.any(),
    version: v.number(),
    publishedAt: v.number(),
    note: v.optional(v.string()),
    kind: v.optional(v.string()),
  }).index("by_slug", ["slug", "version"]),

  themePresets: defineTable({
    name: v.string(),
    theme: v.any(),
    isDefault: v.boolean(),
    createdAt: v.number(),
  }).index("by_name", ["name"]),

  // ---- Analytics (menu app) -------------------------------------------------
  // NOTE: the TV reconnect loop re-subscribing to these is the suspected cause
  // of the prod free-tier burn — re-audit subscription patterns before prod.
  displayAnalytics: defineTable({
    sessionId: v.string(),
    displayType: v.string(), // mobile/tv
    startedAt: v.number(),
    endedAt: v.optional(v.number()),
    viewportSize: v.optional(
      v.object({ width: v.number(), height: v.number() }),
    ),
  })
    .index("by_type", ["displayType"])
    .index("by_date", ["startedAt"]),

  analyticsAggregates: defineTable({
    date: v.string(),
    displayType: v.string(),
    totalSessions: v.number(),
    totalDurationMs: v.number(),
    peakHour: v.optional(v.number()),
  }).index("by_date_type", ["date", "displayType"]),

  // ---- Business lines (menu app) --------------------------------------------
  eventPackages: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    minGuests: v.number(),
    maxGuests: v.number(),
    pricePerPerson: v.number(), // Cents
    depositRequired: v.number(), // Cents
    includedItems: v.array(v.id("menuItems")),
    isActive: v.boolean(),
    createdAt: v.number(),
  }).index("by_active", ["isActive"]),

  cateringMenus: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    minOrderAmount: v.number(), // Cents
    deliveryRadius: v.optional(v.number()), // km
    items: v.array(v.id("menuItems")),
    isActive: v.boolean(),
    createdAt: v.number(),
  }).index("by_active", ["isActive"]),

  schoolMeals: defineTable({
    weekNumber: v.number(),
    year: v.number(),
    dayOfWeek: v.union(
      v.literal("monday"),
      v.literal("tuesday"),
      v.literal("wednesday"),
      v.literal("thursday"),
      v.literal("friday"),
    ),
    items: v.array(v.id("menuItems")),
    pricePerMeal: v.number(), // Cents
    isActive: v.boolean(),
  }).index("by_week", ["year", "weekNumber"]),

  // ---- Config / rollups / audit ---------------------------------------------
  /** Typed singleton: the ONLY place VAT lives. One row, key === "singleton". */
  vatConfig: defineTable({
    key: v.string(),
    rateBps: v.number(),
    mode: v.union(v.literal("inclusive"), v.literal("exclusive")),
  }).index("by_key", ["key"]),

  /** Unified KV settings bag — replaces both apps' `siteSettings`. */
  settings: defineTable({
    key: v.string(),
    value: v.any(),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  /** O(1) rollup patched inside transition mutations — no full-table scans. */
  dailyStats: defineTable({
    dayKey: v.string(),
    orderCount: v.number(),
    grossTotal: v.number(),
    taxTotal: v.number(),
  }).index("by_day", ["dayKey"]),

  /** Per-item change audit (menu app). */
  menuArchive: defineTable({
    menuItemId: v.id("menuItems"),
    snapshot: v.any(),
    changeType: v.string(), // created/updated/deleted
    changedAt: v.number(),
  }).index("by_item", ["menuItemId"]),

  // LEGACY — Google-Sheets sync era. Carried so migration loses nothing; verify
  // whether the Sheets sync is still in use before relying on these in prod.
  syncState: defineTable({
    lastSyncAt: v.number(),
    status: v.string(),
    errorMessage: v.optional(v.string()),
  }),

  dailySnapshots: defineTable({
    date: v.string(),
    snapshot: v.any(),
    createdAt: v.number(),
  }).index("by_date", ["date"]),
});
