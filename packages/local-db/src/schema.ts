import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

// ── helpers ──────────────────────────────────────────────────────────────────
// SQLite has no boolean/JSON types — 0/1 for flags, text for JSON.
// Timestamps are unix-ms integers (same as Convex `v.number()` time).
const now = sql`(unixepoch() * 1000)`;

const jsonCol = (name: string) => text(name);

// ── categories ──────────────────────────────────────────────────────────────
export const categories = sqliteTable(
  "categories",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    displayName: text("display_name").notNull(),
    displayNameLocal: text("display_name_local"),
    subtitle: text("subtitle"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [index("categories_sort_idx").on(t.sortOrder)]
);

// ── menu items ──────────────────────────────────────────────────────────────
export const menuItems = sqliteTable(
  "menu_items",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    descriptionLocal: text("description_local"),
    price: real("price").notNull(), // CZK whole units
    categoryId: text("category_id").references(() => categories.id),
    isAvailable: integer("is_available", { mode: "boolean" }).notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    addedAt: integer("added_at").notNull().default(now),
    lastModifiedAt: integer("last_modified_at").notNull().default(now),
    modificationCount: integer("modification_count").notNull().default(0),
    imageUrl: text("image_url"),
    imageStorageId: text("image_storage_id"),
    isIllustrative: integer("is_illustrative", { mode: "boolean" }),
    allergens: jsonCol("allergens"),
    nameLocal: text("name_local"),
    nameChinese: text("name_chinese"),
    signatureEmoji: text("signature_emoji"),
    allergenNumbers: jsonCol("allergen_numbers"),
    allergenCodes: jsonCol("allergen_codes"),
    quantity: text("quantity"),
    size: jsonCol("size"),
    isSweet: integer("is_sweet", { mode: "boolean" }),
    isFeatured: integer("is_featured", { mode: "boolean" }),
    isGlutenFree: integer("is_gluten_free", { mode: "boolean" }),
    priceCzk: real("price_czk"),
    priceEur: real("price_eur"),
    portionGrams: integer("portion_grams"),
    servingSize: text("serving_size"),
    allergenDetails: jsonCol("allergen_details"),
    nutritionalHighlights: jsonCol("nutritional_highlights"),
    priceTiers: jsonCol("price_tiers"),
    itemCode: text("item_code"),
    servingStyle: text("serving_style"),
    productionMethod: text("production_method"),
    modifiers: jsonCol("modifiers"),
    dietaryTags: jsonCol("dietary_tags"),
    optionGroups: jsonCol("option_groups"),
    drinkOptions: jsonCol("drink_options"),
  },
  (t) => [
    index("menu_items_category_idx").on(t.categoryId),
    index("menu_items_available_idx").on(t.isAvailable),
  ]
);

// ── customer orders (the spine) ────────────────────────────────────────────
export const customerOrders = sqliteTable(
  "customer_orders",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id").notNull(),
    status: text("status", {
      enum: ["active", "submitted", "completed", "cancelled"],
    }).notNull().default("active"),
    items: jsonCol("items").notNull(), // order line items
    subtotal: real("subtotal").notNull().default(0),
    tax: real("tax").notNull().default(0),
    total: real("total").notNull().default(0),
    tableNumber: text("table_number"),
    tableId: text("table_id"),
    source: text("source", { enum: ["qr", "staff", "online"] }),
    kdsStatus: text("kds_status", {
      enum: ["preparing", "ready", "served"],
    }),
    notes: text("notes"),
    dailyNumber: integer("daily_number"),
    dayKey: text("day_key"),
    channel: text("channel", { enum: ["main", "special"] }),
    paymentStatus: text("payment_status", {
      enum: ["unpaid", "processing", "paid", "refunded"],
    }),
    paymentMethod: text("payment_method", {
      enum: ["card", "cash", "pending"],
    }),
    payContext: text("pay_context", { enum: ["qr", "counter"] }),
    paymentIntentId: text("payment_intent_id"),
    amountPaid: real("amount_paid"),
    paidAt: integer("paid_at"),
    refundedAt: integer("refunded_at"),
    orderType: text("order_type", {
      enum: ["dine_in", "preorder", "delivery", "retail"],
    }),
    fulfilment: text("fulfilment", { enum: ["eat_in", "takeaway"] }),
    dueAt: integer("due_at"),
    contact: jsonCol("contact"),
    address: jsonCol("address"),
    createdAt: integer("created_at").notNull().default(now),
    updatedAt: integer("updated_at").notNull().default(now),
  },
  (t) => [
    index("orders_session_idx").on(t.sessionId),
    index("orders_status_idx").on(t.status, t.createdAt),
    index("orders_day_idx").on(t.dayKey, t.dailyNumber),
    index("orders_due_idx").on(t.dueAt),
    index("orders_type_due_idx").on(t.orderType, t.dueAt),
  ]
);

// ── tenders / payments ─────────────────────────────────────────────────────
export const orderPayments = sqliteTable(
  "order_payments",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id").references(() => customerOrders.id),
    tender: text("tender", { enum: ["stripe", "qerko", "cash"] }).notNull(),
    amount: real("amount").notNull(), // minor units, negative = refund
    reference: text("reference").notNull(), // idempotency key
    actor: text("actor").notNull(),
    at: integer("at").notNull().default(now),
  },
  (t) => [
    index("payments_order_idx").on(t.orderId),
    uniqueIndex("payments_reference_idx").on(t.reference),
  ]
);

// ── atomic order-number counters ───────────────────────────────────────────
export const orderCounters = sqliteTable(
  "order_counters",
  {
    id: text("id").primaryKey(),
    dayKey: text("day_key").notNull(),
    channel: text("channel", { enum: ["main", "special"] }).notNull(),
    next: integer("next").notNull().default(1),
  },
  (t) => [uniqueIndex("counters_day_channel_idx").on(t.dayKey, t.channel)]
);

// ── order ledger (hash-chained) ────────────────────────────────────────────
export const orderLedger = sqliteTable(
  "order_ledger",
  {
    seq: integer("seq").primaryKey(),
    orderId: text("order_id").references(() => customerOrders.id),
    action: text("action", {
      enum: [
        "created",
        "item_added",
        "submitted",
        "kds_advanced",
        "paid",
        "refunded",
        "cancelled",
        "completed",
      ],
    }).notNull(),
    summary: text("summary").notNull(),
    payload: jsonCol("payload"),
    prevHash: text("prev_hash").notNull(),
    hash: text("hash").notNull(),
    at: integer("at").notNull().default(now),
  },
  (t) => [
    index("ledger_order_idx").on(t.orderId, t.seq),
  ]
);

// ── ledger head (singleton) ────────────────────────────────────────────────
export const ledgerHead = sqliteTable("ledger_head", {
  id: text("id").primaryKey().default("head"),
  seq: integer("seq").notNull().default(0),
  hash: text("hash").notNull().default("genesis"),
});

// ── floor plans ────────────────────────────────────────────────────────────
export const floorPlans = sqliteTable(
  "floor_plans",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    level: integer("level").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at").notNull().default(now),
    updatedAt: integer("updated_at").notNull().default(now),
  },
  (t) => [
    index("floorplans_active_idx").on(t.isActive),
    index("floorplans_level_idx").on(t.level),
  ]
);

// ── tables ─────────────────────────────────────────────────────────────────
export const tables = sqliteTable(
  "tables",
  {
    id: text("id").primaryKey(),
    label: text("label").notNull(),
    floorId: text("floor_id").references(() => floorPlans.id),
    capacity: integer("capacity").notNull().default(4),
    position: jsonCol("position").notNull(),
    shape: text("shape", { enum: ["round", "square", "rectangle"] }).notNull(),
    status: text("status", {
      enum: ["available", "occupied", "reserved", "cleaning"],
    }).notNull().default("available"),
    activeQrCodeId: text("active_qr_code_id"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at").notNull().default(now),
    updatedAt: integer("updated_at").notNull().default(now),
  },
  (t) => [
    index("tables_floor_idx").on(t.floorId, t.label),
    index("tables_status_idx").on(t.status),
    index("tables_active_idx").on(t.isActive),
  ]
);

// ── QR codes ───────────────────────────────────────────────────────────────
export const qrCodes = sqliteTable(
  "qr_codes",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull(),
    tableId: text("table_id").references(() => tables.id),
    label: text("label").notNull(),
    version: integer("version").notNull().default(1),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    scansCount: integer("scans_count").notNull().default(0),
    lastScannedAt: integer("last_scanned_at"),
    createdAt: integer("created_at").notNull().default(now),
    rotatedAt: integer("rotated_at"),
  },
  (t) => [
    uniqueIndex("qr_token_idx").on(t.token),
    index("qr_table_idx").on(t.tableId, t.isActive),
    index("qr_active_idx").on(t.isActive),
  ]
);

// ── table sessions ─────────────────────────────────────────────────────────
export const tableSessions = sqliteTable(
  "table_sessions",
  {
    id: text("id").primaryKey(),
    tableId: text("table_id").references(() => tables.id),
    dayKey: text("day_key").notNull(),
    seq: integer("seq").notNull(),
    openedViaToken: text("opened_via_token").notNull(),
    status: text("status", { enum: ["open", "closed"] }).notNull().default("open"),
    partySize: integer("party_size"),
    openedAt: integer("opened_at").notNull().default(now),
    closedAt: integer("closed_at"),
  },
  (t) => [
    index("sessions_table_idx").on(t.tableId, t.status),
    index("sessions_day_idx").on(t.dayKey),
    index("sessions_table_day_idx").on(t.tableId, t.dayKey),
  ]
);

// ── reservations ───────────────────────────────────────────────────────────
export const reservations = sqliteTable(
  "reservations",
  {
    id: text("id").primaryKey(),
    reservationType: text("reservation_type", { enum: ["table", "space"] }),
    tableId: text("table_id").references(() => tables.id),
    guestName: text("guest_name").notNull(),
    phone: text("phone").notNull(),
    email: text("email"),
    partySize: integer("party_size").notNull(),
    date: text("date").notNull(),
    timeSlot: text("time_slot").notNull(),
    endTime: text("end_time"),
    eventType: text("event_type"),
    status: text("status", {
      enum: ["pending", "confirmed", "seated", "completed", "cancelled", "no_show"],
    }).notNull().default("pending"),
    notes: text("notes"),
    specialRequests: text("special_requests"),
    createdAt: integer("created_at").notNull().default(now),
    updatedAt: integer("updated_at").notNull().default(now),
    confirmedAt: integer("confirmed_at"),
  },
  (t) => [
    index("reservations_date_idx").on(t.date, t.timeSlot),
    index("reservations_table_idx").on(t.tableId, t.date),
    index("reservations_status_idx").on(t.status, t.date),
    index("reservations_phone_idx").on(t.phone),
  ]
);

// ── admin users ────────────────────────────────────────────────────────────
export const adminUsers = sqliteTable(
  "admin_users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    role: text("role", {
      enum: ["owner", "manager", "waiter", "kitchen"],
    }).notNull(),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    lastLoginAt: integer("last_login_at"),
    createdAt: integer("created_at").notNull().default(now),
    updatedAt: integer("updated_at").notNull().default(now),
  },
  (t) => [
    uniqueIndex("admin_email_idx").on(t.email),
    index("admin_role_idx").on(t.role, t.isActive),
  ]
);

// ── admin sessions ─────────────────────────────────────────────────────────
export const adminSessions = sqliteTable(
  "admin_sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => adminUsers.id),
    token: text("token").notNull(),
    expiresAt: integer("expires_at").notNull(),
    createdAt: integer("created_at").notNull().default(now),
    userAgent: text("user_agent"),
    ipAddress: text("ip_address"),
  },
  (t) => [
    uniqueIndex("sessions_token_idx").on(t.token),
    index("sessions_user_idx").on(t.userId),
    index("sessions_expires_idx").on(t.expiresAt),
  ]
);

// ── login attempts (throttle) ──────────────────────────────────────────────
export const loginAttempts = sqliteTable(
  "login_attempts",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    failures: integer("failures").notNull().default(0),
    lockedUntil: integer("locked_until").notNull().default(0),
    lastFailureAt: integer("last_failure_at").notNull().default(now),
  },
  (t) => [
    uniqueIndex("login_email_idx").on(t.email),
    index("login_last_failure_idx").on(t.lastFailureAt),
  ]
);

// ── media (CMS) ────────────────────────────────────────────────────────────
export const media = sqliteTable(
  "media",
  {
    id: text("id").primaryKey(),
    storageId: text("storage_id").notNull(),
    filename: text("filename").notNull(),
    contentType: text("content_type").notNull(),
    uploadedAt: integer("uploaded_at").notNull().default(now),
    alt: text("alt"),
  },
  (t) => [index("media_upload_idx").on(t.uploadedAt)]
);

// ── gallery items ──────────────────────────────────────────────────────────
export const galleryItems = sqliteTable(
  "gallery_items",
  {
    id: text("id").primaryKey(),
    mediaId: text("media_id").references(() => media.id),
    category: text("category").notNull(),
    title: text("title"),
    description: text("description"),
    isFeatured: integer("is_featured", { mode: "boolean" }).notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: integer("created_at").notNull().default(now),
  },
  (t) => [
    index("gallery_category_idx").on(t.category, t.sortOrder),
    index("gallery_featured_idx").on(t.isFeatured, t.sortOrder),
    index("gallery_sort_idx").on(t.sortOrder),
  ]
);

// ── story content ──────────────────────────────────────────────────────────
export const storyContent = sqliteTable(
  "story_content",
  {
    id: text("id").primaryKey(),
    section: text("section").notNull(),
    title: text("title").notNull(),
    content: text("content").notNull(),
    image: text("image"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("story_section_idx").on(t.section, t.sortOrder)]
);

// ── exports (for drizzle-kit) ─────────────────────────────────────────────
export const schema = {
  categories,
  menuItems,
  customerOrders,
  orderPayments,
  orderCounters,
  orderLedger,
  ledgerHead,
  floorPlans,
  tables,
  qrCodes,
  tableSessions,
  reservations,
  adminUsers,
  adminSessions,
  loginAttempts,
  media,
  galleryItems,
  storyContent,
};
