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
