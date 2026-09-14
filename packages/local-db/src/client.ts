import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { schema } from "./schema";
import { tursoEnv } from "./env";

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
 * Turso credentials are read from the repo-root .env.local via tursoEnv()
 * (Node's --env-file can't parse that file — see src/env.js). Real process env
 * wins: `TURSO_DATABASE_URL=... npx tsx` still overrides the file.
 */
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

export const db = drizzle(client, { schema });

export { schema };
export type Database = typeof db;
