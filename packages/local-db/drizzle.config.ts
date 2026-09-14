import { defineConfig } from "drizzle-kit";

/**
 * Drizzle config for the local prototyping database.
 *
 * Production is Convex. This libsql file exists only so you can iterate on data
 * schema, seed states, and query shapes without touching a shared cloud
 * deployment. Wipe it, rebuild it, migrate it — zero consequences.
 *
 * When a model is locked here, the Convex equivalent is written by hand in
 * apps/web-menu/convex/schema.ts and the matching functions.
 *
 * Driver: @libsql/client (was better-sqlite3). For Turso cloud, set
 * TURSO_DATABASE_URL + TURSO_AUTH_TOKEN instead of LOCAL_DB_URL.
 */
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.TURSO_DATABASE_URL
      ?? process.env.LOCAL_DB_URL
      ?? "file:./packages/local-db/.local/data.db",
  },
  verbose: true,
  strict: false,
});
