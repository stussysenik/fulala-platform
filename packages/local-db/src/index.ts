/**
 * @fulala/local-db
 *
 * Local Drizzle + SQLite backend for fearless data-feature prototyping.
 *
 * NOT FOR PRODUCTION. Port locked models to Convex.
 * See docs/DECISIONS.md D24.
 */
export { db, schema } from "./client";
export type { Database } from "./client";
export { generateQrToken, pragueDayKey } from "./ids";

// Re-export drizzle-orm helpers so consumers resolve the SAME instance
// (and the same @libsql/client types) as this package — avoids duplicate
// @libsql/client installs whose SQL<unknown> types are mutually incompatible.
export { eq, and, desc, asc, sql, like, not, inArray, isNull, isNotNull, between, ne, lt, lte, gt, gte, exists, notLike, notInArray } from "drizzle-orm";

// Re-export all tables for query builders
export {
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
} from "./schema";
