import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Reusable validators for modifiers
const temperatureValidator = v.union(
  v.literal("hot"),
  v.literal("cold"),
  v.literal("room-temp")
);

const noodleTypeValidator = v.union(
  v.literal("thin"),        // 细面
  v.literal("flat"),        // 河粉 ho fun
  v.literal("thick"),       // 粗面 lo mein
  v.literal("hand-pulled"), // 拉面 la mian
  v.literal("rice"),        // 米粉 rice vermicelli
  v.literal("glass"),       // 粉丝 glass noodles
  v.literal("egg")          // 蛋面 egg noodles
);

const fryingDegreeValidator = v.union(
  v.literal("light"),       // Snowflake crisp
  v.literal("golden"),      // Standard
  v.literal("crispy")       // Extra crispy
);

const brothTypeValidator = v.union(
  v.literal("clear"),       // 清汤
  v.literal("bone"),        // 骨汤
  v.literal("spicy"),       // 麻辣
  v.literal("tomato"),      // 番茄
  v.literal("coconut")      // 椰子
);

const spiceLevelValidator = v.union(
  v.literal("mild"),
  v.literal("medium"),
  v.literal("hot"),
  v.literal("extra-hot")
);

const dietaryTagValidator = v.union(
  v.literal("vegetarian"),       // 🥬
  v.literal("vegan"),            // 🌱
  v.literal("contains-seafood"), // 🦐
  v.literal("contains-pork"),    // 🐷
  v.literal("contains-beef"),    // 🐄
  v.literal("contains-chicken"), // 🐔
  v.literal("contains-nuts"),    // 🥜
  v.literal("gluten-free"),      // GF
  v.literal("dairy-free"),       // DF
  v.literal("halal"),            // ☪️
  v.literal("kosher")            // ✡️
);

export default defineSchema({
  categories: defineTable({
    name: v.string(),
    displayName: v.string(),
    displayNameLocal: v.optional(v.string()),   // Czech category name
    subtitle: v.optional(v.string()),           // e.g., "Starters / Předkrmy"
    sortOrder: v.number(),
    isActive: v.boolean(),
  }).index("by_sort", ["sortOrder"]),

  menuItems: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    price: v.number(),              // whole currency units (CZK)
    categoryId: v.id("categories"),
    isAvailable: v.boolean(),
    // Set when an item disappears from the live menu (soft archive). The item is
    // NOT deleted — it remains for order history and returns if re-published.
    // An item is sellable when isAvailable && !archivedAt.
    archivedAt: v.optional(v.number()),
    sortOrder: v.number(),
    addedAt: v.number(),
    lastModifiedAt: v.number(),
    modificationCount: v.number(),
    imageUrl: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    allergens: v.optional(v.array(v.string())),

    // Fulala: Bilingual names
    nameLocal: v.optional(v.string()),              // Czech name
    nameChinese: v.optional(v.string()),            // Chinese characters

    // Fulala: signature-ingredient emoji (🐖 / 🐂 / 🦐 / 🍆 …) — a deliberate,
    // per-item badge rendered beside the name. Kept OUT of nameLocal so it never
    // lands mid-string on the rotated portrait signage. Populated from the old
    // in-name emojis by convex/migrations.ts:extractSignatureEmoji.
    signatureEmoji: v.optional(v.string()),

    // Fulala: EU allergen system
    allergenNumbers: v.optional(v.array(v.number())), // EU allergen numbers [1, 6, 11]
    allergenCodes: v.optional(v.array(v.string())),   // Display codes ["1a", "2", "6"]

    // Fulala: Item details
    quantity: v.optional(v.string()),               // e.g., "3ks", "6ks"
    isSweet: v.optional(v.boolean()),               // Sweet item flag
    isFeatured: v.optional(v.boolean()),            // Star/recommended item
    isGlutenFree: v.optional(v.boolean()),          // GF flag
    priceCZK: v.optional(v.number()),               // CZK price (backup)
    priceEUR: v.optional(v.number()),               // EUR price (backup)

    // Enhanced nutritional and portion information (luxury theme)
    portionGrams: v.optional(v.number()),           // Weight in grams (e.g., 250)
    servingSize: v.optional(v.string()),            // Serving description (e.g., "Serves 2-3 people")
    allergenDetails: v.optional(v.array(v.string())), // Detailed allergen list (e.g., ["peanuts", "tree nuts"])
    nutritionalHighlights: v.optional(v.array(v.string())), // Badges (e.g., ["High Protein", "Low Carb"])

    // Multi-tier pricing (e.g., dumplings sold by 4ks/6ks/12ks)
    priceTiers: v.optional(v.array(v.object({
      quantity: v.string(),  // "4ks", "6ks", "12ks"
      price: v.number(),     // CZK whole units
    }))),

    // Item code for dim sum numbering (e.g., "S1", "F2", "N3")
    itemCode: v.optional(v.string()),

    // Food modifiers (Phase 2)
    modifiers: v.optional(v.object({
      temperature: v.optional(v.array(temperatureValidator)),
      noodleType: v.optional(v.array(noodleTypeValidator)),
      fryingDegree: v.optional(v.array(fryingDegreeValidator)),
      brothType: v.optional(v.array(brothTypeValidator)),
      spiceLevel: v.optional(v.array(spiceLevelValidator)),
    })),

    // Dietary tags for quick identification
    dietaryTags: v.optional(v.array(dietaryTagValidator)),

    // Authoritative per-item option config (ordering MVP). Supersedes the
    // loose `modifiers`/`drinkOptions` reads: when present, this is the only
    // config order validation consults; legacy fields below stay readable
    // and convert to optional groups until items are migrated.
    optionGroups: v.optional(v.array(v.object({
      key: v.string(),            // 'noodleType', 'spiceLevel', 'addOns', ...
      label: v.optional(v.string()),
      values: v.array(v.string()),
      required: v.boolean(),      // customer must pick before add-to-cart
      multi: v.optional(v.boolean()), // allow several picks (add-ons)
    }))),

    // Drink options (Phase 3)
    drinkOptions: v.optional(v.object({
      temperatures: v.array(v.union(v.literal("hot"), v.literal("iced"))),
      defaultTemp: v.optional(v.string()),
      sugarLevels: v.optional(v.array(v.string())), // ["0%", "30%", "50%", "100%"]
      addOns: v.optional(v.array(v.object({
        name: v.string(),      // "Honey", "Lemon", "Boba"
        price: v.number(),     // Additional cents
      }))),
    })),
  })
    .index("by_category", ["categoryId"])
    .index("by_available", ["isAvailable"]),

  // Display Layouts (Phase 1)
  displayLayouts: defineTable({
    layoutType: v.union(
      v.literal("standard-list"),
      v.literal("dim-sum-grid"),
      v.literal("card-grid"),
      v.literal("traditional-chinese")  // Classic dim sum order sheet style
    ),
    pageType: v.optional(v.union(   // Which page type this layout is for
      v.literal("display"),         // For / and /tv pages
      v.literal("order")            // For /order page
    )),
    config: v.object({
      columnsPerRow: v.optional(v.number()),      // 2 for dim sum
      showCheckboxes: v.optional(v.boolean()),   // dim sum style
      showItemNumbers: v.optional(v.boolean()),  // S1, S2, F1, F2
      showImages: v.optional(v.boolean()),
      categoryStyle: v.optional(v.union(
        v.literal("header"),    // Bold section headers
        v.literal("tabs"),      // Tab navigation
        v.literal("colored")    // Color-coded sections
      )),
      showQuantityInput: v.optional(v.boolean()),  // For traditional layout
      colorScheme: v.optional(v.union(             // For traditional layout
        v.literal("classic-red"),
        v.literal("jade-green"),
        v.literal("gold")
      )),
    }),
    isActive: v.boolean(),
  }).index("by_active", ["isActive"])
    .index("by_page_type", ["pageType", "isActive"]),

  // Customer Orders (Phase 4)
  customerOrders: defineTable({
    sessionId: v.string(),
    // Coarse lifecycle column. The kitchen stages (preparing/ready/served) live
    // in `kdsStatus` below; together they project to the flat order state
    // machine (src/lib/domain/orderStateMachine.ts). `cancelled` is terminal.
    status: v.union(
      v.literal("active"),
      v.literal("submitted"),
      v.literal("completed"),
      v.literal("cancelled")
    ),
    items: v.array(v.object({
      menuItemId: v.id("menuItems"),
      name: v.string(),
      quantity: v.number(),
      unitPrice: v.number(),
      selectedModifiers: v.optional(v.object({
        noodleType: v.optional(v.string()),
        temperature: v.optional(v.string()),
        spiceLevel: v.optional(v.string()),
        brothType: v.optional(v.string()),
        fryingDegree: v.optional(v.string()),
        sugarLevel: v.optional(v.string()),
        addOns: v.optional(v.array(v.string())),
      })),
      // Per-line kitchen note ("no peanuts", "extra crispy") — read on the KDS
      // ticket. Distinct from the order-level `notes` below (one whole-order memo).
      note: v.optional(v.string()),
    })),
    subtotal: v.number(),
    tax: v.number(),
    total: v.number(),
    tableNumber: v.optional(v.string()),
    // Commerce/KDS binding (Milestone C/D) — additive, all optional.
    tableId: v.optional(v.id("tables")),
    source: v.optional(v.union(v.literal("qr"), v.literal("staff"), v.literal("online"))),
    // Kitchen lifecycle after submit; undefined == freshly submitted (new).
    kdsStatus: v.optional(
      v.union(v.literal("preparing"), v.literal("ready"), v.literal("served"))
    ),
    notes: v.optional(v.string()),
    // Daily order number (assigned at submit; Prague-day reset). `dailyNumber`
    // is the per-day sequence, `dayKey` the Prague calendar day it belongs to,
    // `channel` separates the "main" run from "special" (off-menu/comp/event)
    // orders that carry their own sequence. All optional: a draft has no number.
    dailyNumber: v.optional(v.number()),
    dayKey: v.optional(v.string()),
    channel: v.optional(v.union(v.literal("main"), v.literal("special"))),
    // Pay-at-table (Phase 4, Stripe). The Stripe PaymentIntent id is the audit
    // handle. All optional — an unpaid / cash order simply never carries these.
    // The webhook is the source of truth for "paid" (never trust the client),
    // and stamps a ledger "paid" event.
    //
    // LEGACY: `paymentStatus` is no longer written and no read path consults it
    // — status is folded from `orderPayments` (`convex/lib/payments.ts`). It
    // survives only so `migrations:backfillOrderPayments` can mine pre-tender
    // orders into rows; it is dropped once prod has been backfilled.
    paymentStatus: v.optional(
      v.union(
        v.literal("unpaid"),
        v.literal("processing"),
        v.literal("paid"),
        v.literal("refunded")
      )
    ),
    // How the order is/was settled and through which surface. `pending` is the
    // pre-checkout default; the QR card loop sets `card`, staff settle sets
    // `cash`. `payContext` records whether the bill is owned by the customer's
    // phone (qr) or the staff counter — drives which pay UI is offered.
    paymentMethod: v.optional(
      v.union(v.literal("card"), v.literal("qerko"), v.literal("cash"), v.literal("pending"))
    ),
    payContext: v.optional(v.union(v.literal("qr"), v.literal("counter"))),
    paymentIntentId: v.optional(v.string()),
    amountPaid: v.optional(v.number()), // minor units (haléř) as Stripe reports
    paidAt: v.optional(v.number()),
    refundedAt: v.optional(v.number()),
    // ── Order type spine (CANON §"four order types") ──────────────────────
    // HOW THE ORDER ENTERS. Independent of tender (how it is paid), which lives
    // in `orderPayments`. Required: `migrations:backfillOrderTypes` ran on
    // 2026-08-01 (16/16 patched, 0 missing), so every order carries all three.
    orderType: v.union(
      v.literal("dine_in"),
      v.literal("preorder"),
      v.literal("delivery"),
      v.literal("retail")
    ),
    // Where it is eaten. A flag, never a fifth order type (D13).
    fulfilment: v.union(v.literal("eat_in"), v.literal("takeaway")),
    // When it must be READY. dine_in = now, preorder = its slot, delivery =
    // slot minus travel, retail = collection. The board sorts by this (D15).
    dueAt: v.number(),
    // Who to reach for an order not tied to a table.
    contact: v.optional(v.object({
      name: v.string(),
      phone: v.optional(v.string()),
      email: v.optional(v.string()),
    })),
    // Delivery only.
    address: v.optional(v.object({
      line1: v.string(),
      city: v.string(),
      postcode: v.string(),
      note: v.optional(v.string()),
    })),
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
    // Reserve-and-prepay binding. When an order is placed through the combined
    // reserve+prepay journey, it is written bound to a `held` reservation; the
    // settlement webhook confirms the reservation and the two ids cross-link.
    // Null for every other order type/path. A reservation id here means the
    // order's table capacity was committed in the binding mutation.
    boundReservationId: v.optional(v.id("reservations")),
  })
    .index("by_session", ["sessionId"])
    .index("by_status", ["status", "createdAt"])
    .index("by_day", ["dayKey", "dailyNumber"])
    .index("by_due", ["dueAt"])
    .index("by_type_due", ["orderType", "dueAt"]),

  // Tenders (CANON §"three tenders"). One row per settlement event against an
  // order; `paymentStatus` is DERIVED from the fold of these rows, never stored
  // as truth. `reference` is the rail's own id (Stripe PaymentIntent, Qerko
  // payment id, or a staff-issued cash receipt id) and is the idempotency key:
  // a duplicate webhook delivery finds the row already there and writes nothing.
  orderPayments: defineTable({
    orderId: v.id("customerOrders"),
    tender: v.union(v.literal("stripe"), v.literal("qerko"), v.literal("cash")),
    // Minor units (haléř). Negative for a refund — the fold sums signed amounts.
    amount: v.number(),
    reference: v.string(),
    actor: v.string(), // staff user id, "webhook", or "guest"
    at: v.number(),
  })
    .index("by_order", ["orderId"])
    .index("by_reference", ["reference"]),

  // ============ KITCHEN PRINTING — the dispatch half of the board ============
  // A print job is a *request to produce a side effect* (paper) and a record that the
  // request was attempted. Printing never mutates order status or stage — the order,
  // board, and ledger are the truth; paper is a consequence. Jobs are oldest-first by
  // `createdAt`; a drainer claims the next `queued` job by atomically transitioning it
  // to `printing` (the status patch is the mutex — concurrent claims serialize on it).
  // Idempotent on (orderId, jobType, generation): a retried submit sees the job already
  // there and returns it. A successful job appends exactly one `printed` ledger event.
  printJobs: defineTable({
    orderId: v.id("customerOrders"),
    jobType: v.union(v.literal("kitchen_ticket"), v.literal("receipt")),
    // Idempotency token derived from the triggering event (submit dailyNumber, ledger
    // seq, or re-print timestamp). Same (orderId, jobType, generation) → same job.
    generation: v.string(),
    status: v.union(
      v.literal("queued"),
      v.literal("printing"),
      v.literal("done"),
      v.literal("failed")
    ),
    attempts: v.number(),
    maxAttempts: v.number(),
    // Snapshot of the printable shape at enqueue time (kitchen ticket row shape /
    // receipt shape), so rendering never re-reads a mutable order.
    payload: v.any(),
    error: v.optional(v.string()),
    claimedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_status_created", ["status", "createdAt"])
    .index("by_order", ["orderId"])
    .index("by_generation", ["orderId", "jobType", "generation"]),

  // Atomic per-day order-number counters. One doc per (dayKey, channel); `next`
  // is the number the NEXT submit will claim. Concurrent submits patch the SAME
  // doc → Convex OCC serializes them → every order gets a distinct number.
  orderCounters: defineTable({
    dayKey: v.string(),
    channel: v.union(v.literal("main"), v.literal("special")),
    next: v.number(),
  }).index("by_day_channel", ["dayKey", "channel"]),

  // Tamper-evident order history (Phase 2) — a hash-chained, append-only
  // ledger that reads like Google Docs version history. `summary` is the human
  // timeline line; `hash` = sha256(canonical(core)) where the core embeds
  // `prevHash`, so editing any earlier event breaks every hash after it.
  // Hashing/verification logic lives in src/lib/domain/ledger.ts (shared, tested).
  orderLedger: defineTable({
    seq: v.number(),                 // global, monotonic, 1-based chain position
    orderId: v.id("customerOrders"), // the order this event belongs to
    action: v.union(
      v.literal("created"),
      v.literal("item_added"),
      v.literal("submitted"),
      v.literal("kds_advanced"),
      v.literal("paid"),
      v.literal("refunded"),
      v.literal("cancelled"),
      v.literal("completed"),
      v.literal("reserved"),
      v.literal("confirmed"),
      v.literal("reservation_released"),
      v.literal("printed")
    ),
    summary: v.string(),             // "Added 2× Beef Noodles"
    payload: v.any(),                // structured snapshot/delta for the action
    prevHash: v.string(),            // hash of event seq-1 (genesis for seq 1)
    hash: v.string(),                // sha256(canonical(core))
    at: v.number(),
  })
    .index("by_seq", ["seq"])
    .index("by_order", ["orderId", "seq"]),

  // Singleton chain head — O(1) append + the integrity anchor. Concurrent
  // appends read+patch this one row, so Convex OCC serializes them and the
  // chain stays strictly linear (same pattern as orderCounters).
  ledgerHead: defineTable({
    seq: v.number(),                 // seq of the latest event (0 == empty)
    hash: v.string(),                // hash of the latest event (genesis if empty)
  }),

  // Event Packages (Phase 5)
  eventPackages: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    minGuests: v.number(),
    maxGuests: v.number(),
    pricePerPerson: v.number(),  // cents
    depositRequired: v.number(), // cents
    includedItems: v.array(v.id("menuItems")),
    isActive: v.boolean(),
    createdAt: v.number(),
  }).index("by_active", ["isActive"]),

  // Catering Menus (Phase 5)
  cateringMenus: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    minOrderAmount: v.number(),  // cents
    deliveryRadius: v.optional(v.number()), // km
    items: v.array(v.id("menuItems")),
    isActive: v.boolean(),
    createdAt: v.number(),
  }).index("by_active", ["isActive"]),

  // School Meals (Phase 5)
  schoolMeals: defineTable({
    weekNumber: v.number(),
    year: v.number(),
    dayOfWeek: v.union(
      v.literal("monday"),
      v.literal("tuesday"),
      v.literal("wednesday"),
      v.literal("thursday"),
      v.literal("friday")
    ),
    items: v.array(v.id("menuItems")),
    pricePerMeal: v.number(), // cents
    isActive: v.boolean(),
  }).index("by_week", ["year", "weekNumber"]),

  menuArchive: defineTable({
    menuItemId: v.id("menuItems"),
    snapshot: v.any(),
    changeType: v.string(),         // "created" | "updated" | "deleted"
    changedAt: v.number(),
  }).index("by_item", ["menuItemId"]),

  // Append-only log of every menu-sync run. One row per run; the admin surface
  // reads `lastSync()` and `recentSyncs(n)` from here. Status is one of the
  // sync-status enum; `error` carries the last error message on failure.
  menuSyncLog: defineTable({
    status: v.union(
      v.literal("succeeded"),
      v.literal("failed"),
      v.literal("invalid"),
      v.literal("unchanged"),
    ),
    itemCount: v.number(),
    created: v.number(),
    updated: v.number(),
    archived: v.number(),
    error: v.optional(v.string()),
    attemptCount: v.number(),
    durationMs: v.number(),
    syncedAt: v.number(),
  }).index("by_synced", ["syncedAt"]),

  // Staff availability overrides. A row here means "ignore the mirror's
  // isAvailability for this item; force it to `available` until cleared." The
  // auto-clear on sync writes an audit entry in `menuSyncLog`, not a silent drop.
  menuItemOverrides: defineTable({
    menuItemId: v.id("menuItems"),
    available: v.boolean(),
    reason: v.string(),
    userId: v.id("adminUsers"),
    createdAt: v.number(),
    // Set when the override is cleared (sync reports the item available again).
    // An override with clearedAt set is inactive and can be archived away.
    clearedAt: v.optional(v.number()),
    clearedBySyncAt: v.optional(v.number()),
  })
    .index("by_item", ["menuItemId"])
    .index("by_active", ["menuItemId", "clearedAt"]),

  dailySnapshots: defineTable({
    date: v.string(),               // YYYY-MM-DD
    snapshot: v.any(),              // Full menu state
    createdAt: v.number(),
  }).index("by_date", ["date"]),

  // Theme and settings
  siteSettings: defineTable({
    key: v.string(),                // "theme" | "restaurant-info"
    value: v.any(),                 // JSON settings
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  // Append-only black box for display pages: one row per publish.
  // Shape shared with add-displays-control-center (slug, settings, version,
  // publishedAt, note); `kind` distinguishes payload flavors additively
  // ("sections" = section composition, future: "page-settings").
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

  // Display analytics
  displayAnalytics: defineTable({
    sessionId: v.string(),
    displayType: v.string(),        // "mobile" | "tv"
    startedAt: v.number(),
    endedAt: v.optional(v.number()),
    viewportSize: v.optional(v.object({ width: v.number(), height: v.number() })),
  })
    .index("by_type", ["displayType"])
    .index("by_date", ["startedAt"]),

  analyticsAggregates: defineTable({
    date: v.string(),               // YYYY-MM-DD
    displayType: v.string(),
    totalSessions: v.number(),
    totalDurationMs: v.number(),
    peakHour: v.optional(v.number()),
  }).index("by_date_type", ["date", "displayType"]),

  // ============ ENGINEERING TICKETING — restaurant work tracking ─────────────
  // A ticket is a unit of work (repair, deep-clean, stock count, complaint). Its
  // current state lives here; its history lives in `ticketEvents` (below). The board is a
  // read of these tables — never a second source. Atlassian-style, but small: a clean
  // status workflow, append-only provenance, role-gated mutations (see convex/tickets.ts).
  tickets: defineTable({
    title: v.string(),
    description: v.string(),
    status: v.union(
      v.literal("open"),
      v.literal("in_progress"),
      v.literal("done"),
      v.literal("blocked"),
      v.literal("cancelled"),
    ),
    priority: v.union(
      v.literal("low"),
      v.literal("medium"),
      v.literal("high"),
      v.literal("urgent"),
    ),
    area: v.union(
      v.literal("kitchen"),
      v.literal("front_of_house"),
      v.literal("bar"),
      v.literal("delivery"),
      v.literal("maintenance"),
      v.literal("admin"),
    ),
    assignee: v.optional(v.id("adminUsers")),
    reporter: v.id("adminUsers"),
    orderId: v.optional(v.id("customerOrders")),
    dueAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_status", ["status", "createdAt"])
    .index("by_assignee", ["assignee", "createdAt"])
    .index("by_area", ["area", "createdAt"]),

  // Append-only provenance for tickets — the same hash-chained model as `orderLedger`.
  // One row per change (created/status_changed/assigned/commented/edited): who, what, the
  // before/after, when. `seq` is per-ticket; `hash` = sha256(canonical(core)) embedding
  // `prevHash`, so editing any earlier event breaks every hash after it. Never updated or
  // deleted — a ticket's full timeline is reconstructable from these rows.
  ticketEvents: defineTable({
    ticketId: v.id("tickets"),
    seq: v.number(),                 // per-ticket, monotonic, 1-based
    type: v.union(
      v.literal("created"),
      v.literal("status_changed"),
      v.literal("assigned"),
      v.literal("commented"),
      v.literal("edited"),
    ),
    actor: v.string(),               // adminUser id (resolved from the token)
    summary: v.string(),             // human timeline line
    fromStatus: v.optional(v.union(
      v.literal("open"),
      v.literal("in_progress"),
      v.literal("done"),
      v.literal("blocked"),
      v.literal("cancelled"),
    )),
    toStatus: v.optional(v.union(
      v.literal("open"),
      v.literal("in_progress"),
      v.literal("done"),
      v.literal("blocked"),
      v.literal("cancelled"),
    )),
    comment: v.optional(v.string()),
    changes: v.optional(v.any()),    // {assignedTo?, priority?, area?, dueAt?}
    prevHash: v.string(),            // hash of the ticket's previous event (genesis for seq 1)
    hash: v.string(),                // sha256(canonical(core))
    at: v.number(),
  }).index("by_ticket", ["ticketId", "seq"]),

  // ============ COMMERCE / SEATING (Milestone B) ============

  // Floor plans — Fulala has two: 2nd floor (9 tables) + top floor (3 tables).
  floorPlans: defineTable({
    name: v.string(),               // human label, e.g. "2. patro", "Horní patro"
    level: v.number(),              // ordering: 2, 3 — also the human floor number
    width: v.number(),              // editor canvas (px)
    height: v.number(),
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_active", ["isActive"])
    .index("by_level", ["level"]),

  // Tables — parametric capacity, free-text human label (provision modes, not a
  // rigid scheme). Status transitions are applied immutably (new value written,
  // history preserved via tableSessions, never destructive overwrite of records).
  tables: defineTable({
    label: v.string(),              // human, staff-spoken: "2-1", "3-3", or any name
    floorId: v.id("floorPlans"),
    capacity: v.number(),           // parametric; default 4, editable
    position: v.object({            // for the floor-plan editor
      x: v.number(),
      y: v.number(),
      width: v.number(),
      height: v.number(),
      rotation: v.optional(v.number()),
    }),
    shape: v.union(v.literal("round"), v.literal("square"), v.literal("rectangle")),
    status: v.union(
      v.literal("available"),
      v.literal("occupied"),
      v.literal("reserved"),
      v.literal("cleaning")
    ),
    activeQrCodeId: v.optional(v.id("qrCodes")), // current bound code
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_floor", ["floorId", "label"])
    .index("by_status", ["status"])
    .index("by_active", ["isActive"]),

  // QR codes — crypto-secure. `token` is a 128-bit CSPRNG bearer secret carried
  // in the scan URL (unguessable, not enumerable like the old "TBL-A1"). Rotation
  // issues a new token and deactivates the prior one without deleting history.
  qrCodes: defineTable({
    token: v.string(),              // base64url(16 random bytes) — the URL secret
    tableId: v.id("tables"),
    label: v.string(),              // mirror of table label for dashboard display
    version: v.number(),            // increments on rotate
    isActive: v.boolean(),          // deactivate/rotate flips to false
    scansCount: v.number(),
    lastScannedAt: v.optional(v.number()),
    createdAt: v.number(),
    rotatedAt: v.optional(v.number()),
  })
    .index("by_token", ["token"])
    .index("by_table", ["tableId", "isActive"])
    .index("by_active", ["isActive"]),

  // Rotation audit (qr-rotation) — one row per code actually minted, never on
  // the idempotent no-op path. `previousCodeId` is undefined for a first issue.
  qrRotationLog: defineTable({
    tableId: v.id("tables"),
    previousCodeId: v.optional(v.id("qrCodes")),
    newCodeId: v.id("qrCodes"),
    rotatedAt: v.number(),
    reason: v.union(v.literal("scheduled"), v.literal("manual")),
  }).index("by_table", ["tableId", "rotatedAt"]),

  // Table sessions — the daily customer-provisioning unit. `dayKey` (Prague TZ)
  // gives the daily reset; `seq` is the Nth party seated at this table that day.
  // A session is opened by a scan and closed on settle; records are append-only.
  tableSessions: defineTable({
    tableId: v.id("tables"),
    dayKey: v.string(),             // YYYY-MM-DD (Europe/Prague)
    seq: v.number(),                // daily seating order for this table
    openedViaToken: v.string(),     // which QR token opened it (audit)
    status: v.union(v.literal("open"), v.literal("closed")),
    partySize: v.optional(v.number()),
    openedAt: v.number(),
    closedAt: v.optional(v.number()),
  })
    .index("by_table", ["tableId", "status"])
    .index("by_day", ["dayKey"])
    .index("by_table_day", ["tableId", "dayKey"]),

  // ============================================================
  // web-site CMS consolidation — Phase 1 (additive only).
  // New tables the canonical backend lacked; no existing table or
  // data is touched. These host the marketing-site features
  // (media, gallery, story, reservations, admin auth) so web-site
  // can run on this one centralized fulala-platform-menu backend.
  // Shared concepts (menuItems/categories/tables/qrCodes) are NOT
  // duplicated here — web-site adapts to canonical's model.
  // ============================================================

  // Uploaded media (images) for gallery/story/menu imagery.
  media: defineTable({
    storageId: v.id("_storage"),
    filename: v.string(),
    contentType: v.string(),
    uploadedAt: v.number(),
    alt: v.optional(v.string()),
  }).index("by_upload", ["uploadedAt"]),

  // Story / "Náš příběh" editorial sections.
  storyContent: defineTable({
    section: v.string(),            // "intro", "origin", "team", "values"
    title: v.string(),
    content: v.string(),            // Markdown or plain text
    image: v.optional(v.id("_storage")),
    sortOrder: v.number(),
  }).index("by_section", ["section", "sortOrder"]),

  // Photo showcase entries, each backed by a media record.
  galleryItems: defineTable({
    mediaId: v.id("media"),
    category: v.string(),           // "food", "interior", "team", "events"
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    isFeatured: v.boolean(),
    sortOrder: v.number(),
    createdAt: v.number(),
  })
    .index("by_category", ["category", "sortOrder"])
    .index("by_featured", ["isFeatured", "sortOrder"])
    .index("by_sort", ["sortOrder"]),

  // Table & space bookings (references canonical `tables` by id only).
  reservations: defineTable({
    reservationType: v.optional(v.union(v.literal("table"), v.literal("space"))),
    tableId: v.optional(v.id("tables")),
    guestName: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    partySize: v.number(),
    date: v.string(),               // "2026-01-21"
    timeSlot: v.string(),           // "18:00"
    endTime: v.optional(v.string()),
    eventType: v.optional(v.string()),
    status: v.union(
      v.literal("pending"),
      v.literal("held"),
      v.literal("confirmed"),
      v.literal("seated"),
      v.literal("completed"),
      v.literal("cancelled"),
      v.literal("no_show")
    ),
    notes: v.optional(v.string()),
    specialRequests: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    confirmedAt: v.optional(v.number()),
    // Reserve-and-prepay. `held` reservations are time-boxed: `heldAt` is when
    // the hold was placed, and the TTL job cancels any `held` row whose
    // `heldAt + window` has passed. Null for every other status/path.
    heldAt: v.optional(v.number()),
    boundOrderId: v.optional(v.id("customerOrders")),
  })
    .index("by_date", ["date", "timeSlot"])
    .index("by_table", ["tableId", "date"])
    .index("by_status", ["status", "date"])
    .index("by_phone", ["phone"]),

  // Reserve-and-prepay capacity: one contended row per [date, timeSlot]. The
  // binding mutation reads `count`, re-checks it against the schedule's
  // capacity, and patches `count + 1` all inside one transaction — so two
  // guests racing for the last table serialize on this row and exactly one
  // wins (the other re-reads the now-full count and throws). Mirrors the
  // `orderCounters` / `ledgerHead` OCC pattern. A row is created lazily on the
  // first claim for its slot; released holds and TTL jobs decrement it.
  slotCapacity: defineTable({
    date: v.string(), // "2026-01-21"
    timeSlot: v.string(), // "18:00"
    count: v.number(), // committed tables for this slot (held + confirmed + seated)
  })
    .index("by_slot", ["date", "timeSlot"]),

  // web-site admin staff accounts (separate from web-menu's admin auth).
  adminUsers: defineTable({
    email: v.string(),
    passwordHash: v.string(),
    name: v.string(),
    // Four-role model (launch-four-role-ordering). `customer` is NOT a role here —
    // it is an anonymous QR/session principal with no login. Only staff carry a role.
    role: v.union(
      v.literal("owner"),
      v.literal("manager"),
      v.literal("waiter"),
      v.literal("kitchen")
    ),
    isActive: v.boolean(),
    lastLoginAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_role", ["role", "isActive"]),

  // web-site admin login sessions.
  adminSessions: defineTable({
    userId: v.id("adminUsers"),
    token: v.string(),
    expiresAt: v.number(),
    createdAt: v.number(),
    userAgent: v.optional(v.string()),
    ipAddress: v.optional(v.string()),
  })
    .index("by_token", ["token"])
    .index("by_user", ["userId"])
    .index("by_expires", ["expiresAt"]),

  // Failed-login streak per email. The escalating lockout windows are computed by
  // src/lib/domain/loginThrottle.ts; a successful login deletes the row.
  loginAttempts: defineTable({
    email: v.string(),
    failures: v.number(),
    lockedUntil: v.number(),
    lastFailureAt: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_last_failure", ["lastFailureAt"]),
});
