/**
 * Create all tables directly via @libsql/client.
 *
 * Drizzle-kit bundles libsql (which fails on this platform), so for the local
 * prototyping DB we create tables from the Drizzle schema definition directly.
 * Drizzle's query builder still works against these tables — we only bypass
 * drizzle-kit's migration runner.
 *
 * Run: pnpm --filter @fulala/local-db db:push
 *
 * Driver: @libsql/client (was better-sqlite3). Executes DDL via
 * client.execute() / client.batch() instead of better-sqlite3's exec().
 */
import { createClient } from "@libsql/client";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tursoEnv } from "./env";

const here = dirname(fileURLToPath(import.meta.url));
const env = tursoEnv();

const url = process.env.TURSO_DATABASE_URL
  ?? env.TURSO_DATABASE_URL
  ?? process.env.LOCAL_DB_URL
  ?? `file:${resolve(here, "../.local/data.db")}`;

const client = createClient({
  url,
  authToken: process.env.TURSO_AUTH_TOKEN ?? env.TURSO_AUTH_TOKEN,
  syncUrl: process.env.TURSO_SYNC_URL ?? env.TURSO_SYNC_URL,
});

// DDL derived from schema.ts — keeps drizzle query builder working while
// bypassing drizzle-kit's libsql dependency.
const DDL = `
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  display_name_local TEXT,
  subtitle TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS categories_sort_idx ON categories(sort_order);

CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  description_local TEXT,
  price REAL NOT NULL,
  category_id TEXT REFERENCES categories(id),
  is_available INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  added_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  last_modified_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  modification_count INTEGER NOT NULL DEFAULT 0,
  image_url TEXT,
  image_storage_id TEXT,
  is_illustrative INTEGER,
  allergens TEXT,
  name_local TEXT,
  name_chinese TEXT,
  signature_emoji TEXT,
  allergen_numbers TEXT,
  allergen_codes TEXT,
  quantity TEXT,
  size TEXT,
  is_sweet INTEGER,
  is_featured INTEGER,
  is_gluten_free INTEGER,
  price_czk REAL,
  price_eur REAL,
  portion_grams INTEGER,
  serving_size TEXT,
  allergen_details TEXT,
  nutritional_highlights TEXT,
  price_tiers TEXT,
  item_code TEXT,
  serving_style TEXT,
  production_method TEXT,
  modifiers TEXT,
  dietary_tags TEXT,
  option_groups TEXT,
  drink_options TEXT
);
CREATE INDEX IF NOT EXISTS menu_items_category_idx ON menu_items(category_id);
CREATE INDEX IF NOT EXISTS menu_items_available_idx ON menu_items(is_available);

CREATE TABLE IF NOT EXISTS customer_orders (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  items TEXT NOT NULL,
  subtotal REAL NOT NULL DEFAULT 0,
  tax REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  table_number TEXT,
  table_id TEXT,
  source TEXT,
  kds_status TEXT,
  notes TEXT,
  daily_number INTEGER,
  day_key TEXT,
  channel TEXT,
  payment_status TEXT,
  payment_method TEXT,
  pay_context TEXT,
  payment_intent_id TEXT,
  amount_paid REAL,
  paid_at INTEGER,
  refunded_at INTEGER,
  order_type TEXT,
  fulfilment TEXT,
  due_at INTEGER,
  contact TEXT,
  address TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
CREATE INDEX IF NOT EXISTS orders_session_idx ON customer_orders(session_id);
CREATE INDEX IF NOT EXISTS orders_status_idx ON customer_orders(status, created_at);
CREATE INDEX IF NOT EXISTS orders_day_idx ON customer_orders(day_key, daily_number);
CREATE INDEX IF NOT EXISTS orders_due_idx ON customer_orders(due_at);
CREATE INDEX IF NOT EXISTS orders_type_due_idx ON customer_orders(order_type, due_at);

CREATE TABLE IF NOT EXISTS order_payments (
  id TEXT PRIMARY KEY,
  order_id TEXT REFERENCES customer_orders(id),
  tender TEXT NOT NULL,
  amount REAL NOT NULL,
  reference TEXT NOT NULL,
  actor TEXT NOT NULL,
  at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
CREATE INDEX IF NOT EXISTS payments_order_idx ON order_payments(order_id);
CREATE UNIQUE INDEX IF NOT EXISTS payments_reference_idx ON order_payments(reference);

CREATE TABLE IF NOT EXISTS order_counters (
  id TEXT PRIMARY KEY,
  day_key TEXT NOT NULL,
  channel TEXT NOT NULL,
  next INTEGER NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX IF NOT EXISTS counters_day_channel_idx ON order_counters(day_key, channel);

CREATE TABLE IF NOT EXISTS order_ledger (
  seq INTEGER PRIMARY KEY,
  order_id TEXT REFERENCES customer_orders(id),
  action TEXT NOT NULL,
  summary TEXT NOT NULL,
  payload TEXT,
  prev_hash TEXT NOT NULL,
  hash TEXT NOT NULL,
  at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
CREATE INDEX IF NOT EXISTS ledger_order_idx ON order_ledger(order_id, seq);

CREATE TABLE IF NOT EXISTS ledger_head (
  id TEXT PRIMARY KEY DEFAULT 'head',
  seq INTEGER NOT NULL DEFAULT 0,
  hash TEXT NOT NULL DEFAULT 'genesis'
);

CREATE TABLE IF NOT EXISTS floor_plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  level INTEGER NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
CREATE INDEX IF NOT EXISTS floorplans_active_idx ON floor_plans(is_active);
CREATE INDEX IF NOT EXISTS floorplans_level_idx ON floor_plans(level);

CREATE TABLE IF NOT EXISTS tables (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  floor_id TEXT REFERENCES floor_plans(id),
  capacity INTEGER NOT NULL DEFAULT 4,
  position TEXT NOT NULL,
  shape TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'available',
  active_qr_code_id TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
CREATE INDEX IF NOT EXISTS tables_floor_idx ON tables(floor_id, label);
CREATE INDEX IF NOT EXISTS tables_status_idx ON tables(status);
CREATE INDEX IF NOT EXISTS tables_active_idx ON tables(is_active);

CREATE TABLE IF NOT EXISTS qr_codes (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  table_id TEXT REFERENCES tables(id),
  label TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  scans_count INTEGER NOT NULL DEFAULT 0,
  last_scanned_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  rotated_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS qr_token_idx ON qr_codes(token);
CREATE INDEX IF NOT EXISTS qr_table_idx ON qr_codes(table_id, is_active);
CREATE INDEX IF NOT EXISTS qr_active_idx ON qr_codes(is_active);

CREATE TABLE IF NOT EXISTS table_sessions (
  id TEXT PRIMARY KEY,
  table_id TEXT REFERENCES tables(id),
  day_key TEXT NOT NULL,
  seq INTEGER NOT NULL,
  opened_via_token TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  party_size INTEGER,
  opened_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  closed_at INTEGER
);
CREATE INDEX IF NOT EXISTS sessions_table_idx ON table_sessions(table_id, status);
CREATE INDEX IF NOT EXISTS sessions_day_idx ON table_sessions(day_key);
CREATE INDEX IF NOT EXISTS sessions_table_day_idx ON table_sessions(table_id, day_key);

CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY,
  reservation_type TEXT,
  table_id TEXT REFERENCES tables(id),
  guest_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  party_size INTEGER NOT NULL,
  date TEXT NOT NULL,
  time_slot TEXT NOT NULL,
  end_time TEXT,
  event_type TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  notes TEXT,
  special_requests TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  confirmed_at INTEGER
);
CREATE INDEX IF NOT EXISTS reservations_date_idx ON reservations(date, time_slot);
CREATE INDEX IF NOT EXISTS reservations_table_idx ON reservations(table_id, date);
CREATE INDEX IF NOT EXISTS reservations_status_idx ON reservations(status, date);
CREATE INDEX IF NOT EXISTS reservations_phone_idx ON reservations(phone);

CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  last_login_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
CREATE UNIQUE INDEX IF NOT EXISTS admin_email_idx ON admin_users(email);
CREATE INDEX IF NOT EXISTS admin_role_idx ON admin_users(role, is_active);

CREATE TABLE IF NOT EXISTS admin_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES admin_users(id),
  token TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  user_agent TEXT,
  ip_address TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS sessions_token_idx ON admin_sessions(token);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON admin_sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON admin_sessions(expires_at);

CREATE TABLE IF NOT EXISTS login_attempts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  failures INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  last_failure_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
CREATE UNIQUE INDEX IF NOT EXISTS login_email_idx ON login_attempts(email);
CREATE INDEX IF NOT EXISTS login_last_failure_idx ON login_attempts(last_failure_at);

CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  storage_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  uploaded_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  alt TEXT
);
CREATE INDEX IF NOT EXISTS media_upload_idx ON media(uploaded_at);

CREATE TABLE IF NOT EXISTS gallery_items (
  id TEXT PRIMARY KEY,
  media_id TEXT REFERENCES media(id),
  category TEXT NOT NULL,
  title TEXT,
  description TEXT,
  is_featured INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
CREATE INDEX IF NOT EXISTS gallery_category_idx ON gallery_items(category, sort_order);
CREATE INDEX IF NOT EXISTS gallery_featured_idx ON gallery_items(is_featured, sort_order);
CREATE INDEX IF NOT EXISTS gallery_sort_idx ON gallery_items(sort_order);

CREATE TABLE IF NOT EXISTS story_content (
  id TEXT PRIMARY KEY,
  section TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  image TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS story_section_idx ON story_content(section, sort_order);
`;

const statements = DDL.split(";").map((s) => s.trim()).filter(Boolean);
for (const stmt of statements) {
  await client.execute(stmt);
}

console.log(`✅ Schema pushed to ${url}`);
console.log("   Tables created: categories, menu_items, customer_orders, order_payments,");
console.log("     order_counters, order_ledger, ledger_head, floor_plans, tables, qr_codes,");
console.log("     table_sessions, reservations, admin_users, admin_sessions, login_attempts,");
console.log("     media, gallery_items, story_content");
