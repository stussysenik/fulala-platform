import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { schema } from "./schema";

/**
 * Local libsql database client.
 *
 * Production uses Convex. This is the prototyping sandbox — iterate on schema,
 * seed states, and query shapes without touching a shared cloud deployment.
 *
 * Driver: @libsql/client (was better-sqlite3). Drizzle's query API is identical
 * regardless of driver. Accepts both `file:` URLs (local) and remote libsql/Turso
 * URLs (when TURSO_DATABASE_URL is set) — swap by env, not by code.
 *
 * Deviation from openspec: using a local libsql file instead of Turso cloud
 * (Turso auth not available in this environment). The driver swap to @libsql/client
 * is the portable part; a Turso URL drops in by setting TURSO_DATABASE_URL.
 */
const here = dirname(fileURLToPath(import.meta.url));

const url = process.env.TURSO_DATABASE_URL
  ?? process.env.LOCAL_DB_URL
  ?? `file:${resolve(here, "../.local/data.db")}`;

const client = createClient({
  url,
  authToken: process.env.TURSO_AUTH_TOKEN,
  syncUrl: process.env.TURSO_SYNC_URL,
});

export const db = drizzle(client, { schema });

export { schema };
export type Database = typeof db;
